// Package digest turns SKE release-notes pages into a planned release digest email.
package digest

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"html"
	"io"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/yuin/goldmark"
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
	"github.com/yuin/goldmark/util"
)

// Record is the release record: when digests started, which digest email
// each release went into, and each digest's Slack message and hold.
type Record struct {
	GoLive   string                  `json:"goLive"`
	Releases []RecordedRelease       `json:"releases"`
	Digests  map[string]DigestRecord `json:"digests,omitempty"`
}

// DigestRecord is a digest email's Slack message, its scheduled hold-end
// ping, and when the hold ends (RFC 3339).
type DigestRecord struct {
	SlackChannel            string `json:"slackChannel,omitempty"`
	SlackMessageTs          string `json:"slackMessageTs,omitempty"`
	SlackScheduledMessageID string `json:"slackScheduledMessageId,omitempty"`
	HoldEndsAt              string `json:"holdEndsAt,omitempty"`
}

// RecordedRelease ties one release to the digest email it went into.
type RecordedRelease struct {
	ID            string  `json:"id"`
	DigestEmailID *string `json:"digestEmailId"`
}

// Email is a planned digest email.
type Email struct {
	Subject string
	HTML    string
}

// SelectPending returns the releases on or after the go-live date that the
// record does not tie to a digest email yet: SKE releases first, then the
// rest, each newest first, then by component.
func SelectPending(record Record, releases []Release) []Release {
	sent := map[string]bool{}
	for _, r := range record.Releases {
		if r.DigestEmailID != nil && *r.DigestEmailID != "" {
			sent[r.ID] = true
		}
	}

	pending := []Release{}
	for _, r := range releases {
		if r.Date >= record.GoLive && !sent[r.ID] {
			pending = append(pending, r)
		}
	}
	sortNewestFirst(pending)
	return pending
}

// RenderEmail renders the digest email for the given releases, after an
// introductory sentence. Releases of the same component are nested under
// one heading for that component, in the order the component first appears;
// within a component, releases keep the order they were given in.
func RenderEmail(releases []Release) Email {
	components := []string{}
	byComponent := map[string][]Release{}
	for _, r := range releases {
		if _, seen := byComponent[r.Component]; !seen {
			components = append(components, r.Component)
		}
		byComponent[r.Component] = append(byComponent[r.Component], r)
	}

	sections := []string{"<p>The latest SKE releases</p>\n<br>"}
	for _, component := range components {
		sections = append(sections, fmt.Sprintf("<h2>%s</h2>", html.EscapeString(component)))
		for _, r := range byComponent[component] {
			sections = append(sections, strings.Join([]string{
				fmt.Sprintf("<h3>%s</h3>", html.EscapeString(r.Label)),
				fmt.Sprintf(`<p>Released %s. <a href="%s">Read the release notes</a>.</p>`,
					longDate(r.Date), html.EscapeString(r.PageURL)),
				breakAfterReleaseTypes(renderMarkdown(r.Body)),
			}, "\n"))
		}
	}

	return Email{
		Subject: "SKE release updates: " + strings.Join(components, ", "),
		HTML:    strings.Join(sections, "\n"),
	}
}

// WriteOutputs writes the planned email in the GitHub Actions step-output
// format. Multi-line values use a random delimiter so the content cannot end
// the value early.
func WriteOutputs(w io.Writer, releases []Release, email Email) error {
	ids := []string{}
	for _, r := range releases {
		ids = append(ids, r.ID)
	}
	idsJSON, err := json.Marshal(ids)
	if err != nil {
		return err
	}

	if _, err := fmt.Fprintf(w, "has_releases=%t\nrelease_ids=%s\n", len(releases) > 0, idsJSON); err != nil {
		return err
	}
	if len(releases) == 0 {
		return nil
	}

	delimiter, err := randomDelimiter()
	if err != nil {
		return err
	}
	_, err = fmt.Fprintf(w, "subject=%s\nhtml<<%s\n%s\n%s\n", email.Subject, delimiter, email.HTML, delimiter)
	return err
}

func randomDelimiter() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return "EOF_" + hex.EncodeToString(b), nil
}

func longDate(isoDate string) string {
	date, err := time.Parse("2006-01-02", isoDate)
	if err != nil {
		return isoDate
	}
	return date.Format("2 January 2006")
}

// absoluteLinks points root-relative links at the docs site, so they work
// from an email.
type absoluteLinks struct{}

func (absoluteLinks) Transform(doc *ast.Document, _ text.Reader, _ parser.Context) {
	_ = ast.Walk(doc, func(n ast.Node, entering bool) (ast.WalkStatus, error) {
		if !entering {
			return ast.WalkContinue, nil
		}
		switch node := n.(type) {
		case *ast.Link:
			node.Destination = absolute(node.Destination)
		case *ast.Image:
			node.Destination = absolute(node.Destination)
		}
		return ast.WalkContinue, nil
	})
}

func absolute(destination []byte) []byte {
	if bytes.HasPrefix(destination, []byte("/")) && !bytes.HasPrefix(destination, []byte("//")) {
		return append([]byte(SiteURL), destination...)
	}
	return destination
}

var markdown = goldmark.New(goldmark.WithParserOptions(
	parser.WithASTTransformers(util.Prioritized(absoluteLinks{}, 100)),
))

func renderMarkdown(source string) string {
	var out bytes.Buffer
	if err := markdown.Convert([]byte(source), &out); err != nil {
		return "<pre>" + html.EscapeString(source) + "</pre>"
	}
	return strings.TrimSpace(out.String())
}

// releaseTypeHeading matches a heading line in a rendered release body, such
// as <h4>Features</h4>: each starts one release type's section.
var releaseTypeHeading = regexp.MustCompile(`(?m)^<h[1-6]>`)

// breakAfterReleaseTypes ends each release type's section (such as Features
// or Bug Fixes) with a line break, so sections do not run into each other.
func breakAfterReleaseTypes(body string) string {
	starts := releaseTypeHeading.FindAllStringIndex(body, -1)
	if len(starts) == 0 {
		return body
	}
	var out strings.Builder
	previous := 0
	for _, start := range starts {
		if start[0] > 0 {
			out.WriteString(body[previous:start[0]])
			out.WriteString("<br>\n")
			previous = start[0]
		}
	}
	out.WriteString(body[previous:])
	out.WriteString("\n<br>")
	return out.String()
}

// sortNewestFirst orders SKE's own releases first, then the rest. Within
// each group, releases are newest first, then by component.
func sortNewestFirst(releases []Release) {
	sort.SliceStable(releases, func(i, j int) bool {
		if isSKE(releases[i]) != isSKE(releases[j]) {
			return isSKE(releases[i])
		}
		if releases[i].Date != releases[j].Date {
			return releases[i].Date > releases[j].Date
		}
		return releases[i].Component < releases[j].Component
	})
}

// isSKE reports whether a release is of SKE itself, rather than of one of its
// components or integrations (such as ske-operator).
func isSKE(r Release) bool {
	return strings.HasPrefix(r.ID, "ske@")
}
