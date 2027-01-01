import React, { useEffect, useState } from "react";
import Layout from "@theme/Layout";
import Link from "@docusaurus/Link";
import clsx from "clsx";
import styles from "./roadmap.module.scss";
// roadmap.json when the deploy has fetched it, otherwise roadmap.sample.json.
// See plugins/roadmap-data.cjs.
import data from "@roadmap/data";
import type { Column, Roadmap, RoadmapItem } from "./types";

const roadmap = data as Roadmap;

const SHIPPED_SHOWN = 6;

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// "Kratix, SKE and SKA"
const listFormat = new Intl.ListFormat("en-GB");

function formatDate(isoDate: string) {
  return dateFormat.format(new Date(isoDate.slice(0, 10) + "T00:00:00Z"));
}

function itemsIn(column: Column) {
  return roadmap.items.filter((item) => item.column === column);
}

function newestFirst(a: RoadmapItem, b: RoadmapItem) {
  return (
    (b.completed ?? "").localeCompare(a.completed ?? "") ||
    a.id.localeCompare(b.id)
  );
}

// The data contract only allows http and https links. Checked here too, so a
// bad link in the data can't become a javascript: link.
function isWebLink(url: string | undefined) {
  return /^https?:\/\//.test(url ?? "");
}

function ToggleIcon() {
  return (
    <svg
      className={styles.toggle}
      viewBox="0 0 16 16"
      width="20"
      height="20"
      aria-hidden="true"
    >
      <path
        d="M1.5 4.5 8 11l6.5-6.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

function InfoButton({ text }: { text: string }) {
  return (
    <button type="button" className={styles.info} aria-label={text}>
      <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
        <circle cx="9" cy="9" r="8" fill="none" stroke="currentColor" />
        <path d="M9 8v5M9 5v1.6" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    </button>
  );
}

function Meta({ label, children }) {
  return (
    <span>
      {label} <strong>{children}</strong>
    </span>
  );
}

function Section({
  heading,
  ruled = false,
  children,
}: {
  heading: string;
  ruled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h4 className={clsx(styles.sectionHeading, ruled && styles.ruled)}>
        {heading}
      </h4>
      {children}
    </div>
  );
}

function Tags({ item }: { item: RoadmapItem }) {
  if (!item.products && !item.releaseLevel) {
    return null;
  }
  return (
    <ul className={styles.tags}>
      {item.products && (
        <li className={styles.tag}>{listFormat.format(item.products)}</li>
      )}
      {item.releaseLevel && (
        <li className={styles.tag}>{item.releaseLevel}</li>
      )}
    </ul>
  );
}

function ItemDetails({ item }: { item: RoadmapItem }) {
  const shipped = item.column === "shipped";
  return (
    <details id={item.id} className={styles.item}>
      <summary className={styles.itemSummary}>
        <div className={styles.itemHeading}>
          <h3 className={styles.itemTitle}>{item.title}</h3>
          {item.started && (
            <div className={styles.itemMeta}>
              <Meta label="Started">{formatDate(item.started)}</Meta>
            </div>
          )}
          {shipped && (
            <div className={styles.itemMeta}>
              <Meta label="Completed">{formatDate(item.completed)}</Meta>
              <Meta label="Released in">
                {item.releasedIn ?? (
                  <Link to="/ske/releases/">See release notes</Link>
                )}
              </Meta>
            </div>
          )}
        </div>
        <ToggleIcon />
      </summary>
      <div className={styles.itemBody}>
        <Tags item={item} />
        {item.userStory && (
          <Section heading="User story">
            <blockquote className={styles.userStory}>
              {item.userStory}
            </blockquote>
          </Section>
        )}
        {item.summary && (
          <Section heading={shipped ? "Summary" : "The problem"}>
            <p className={styles.text}>{item.summary}</p>
          </Section>
        )}
        {isWebLink(item.announcement) && (
          <Section heading="Announcement" ruled>
            <Link href={item.announcement}>Read the announcement</Link>
          </Section>
        )}
        {isWebLink(item.docs) ? (
          <Section heading="Technical docs" ruled>
            <Link href={item.docs}>Read the docs</Link>
          </Section>
        ) : (
          !shipped && (
            <Section heading="Technical docs" ruled>
              <p className={styles.docsNote}>
                Technical docs will be published with the release.
              </p>
            </Section>
          )
        )}
      </div>
    </details>
  );
}

function RoadmapColumn({
  column,
  label,
  note,
}: {
  column: Column;
  label: string;
  note: string;
}) {
  const items = itemsIn(column);
  return (
    <section
      className={clsx(styles.column, styles[column])}
      aria-labelledby={`roadmap-${column}`}
    >
      <div className={styles.chevron}>
        <h2 id={`roadmap-${column}`} className={styles.chevronLabel}>
          {label}
        </h2>
        <InfoButton text={note} />
        <span className={styles.count}>{items.length}</span>
        <span className={styles.tooltip} aria-hidden="true">
          {note}
        </span>
      </div>
      <ul className={styles.columnItems}>
        {items.map((item) =>
          column === "later" ? (
            <li key={item.id} id={item.id} className={styles.laterItem}>
              {item.title}
            </li>
          ) : (
            <li key={item.id}>
              <ItemDetails item={item} />
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

// Opens the item named in the URL fragment, such as /roadmap#<id>, showing
// every shipped item first if it is one of the older ones.
function useOpenItemFromHash(shipped: RoadmapItem[], showAll: () => void) {
  const [target, setTarget] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => {
      let id: string;
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return;
      }
      if (shipped.findIndex((item) => item.id === id) >= SHIPPED_SHOWN) {
        showAll();
      }
      setTarget(id || null);
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  return target;
}

export default function RoadmapPage(): JSX.Element {
  const shipped = itemsIn("shipped").sort(newestFirst);
  const [showAllShipped, setShowAllShipped] = useState(false);
  const target = useOpenItemFromHash(shipped, () => setShowAllShipped(true));

  useEffect(() => {
    const element = target && document.getElementById(target);
    if (!element) {
      return;
    }
    if (element instanceof HTMLDetailsElement) {
      element.open = true;
    }
    element.scrollIntoView();
  }, [target]);

  const shownShipped = showAllShipped
    ? shipped
    : shipped.slice(0, SHIPPED_SHOWN);

  return (
    <Layout
      title="Roadmap"
      description="What we have shipped, are building and are planning next for Syntasso Kratix Enterprise."
    >
      <header className={styles.header}>
        <div className={clsx(styles.inner, styles.headerInner)}>
          <h1 className={styles.headerTitle}>
            Syntasso Kratix Enterprise roadmap
          </h1>
          <p className={styles.updated}>
            Last updated {formatDate(roadmap.syncedAt)}
          </p>
        </div>
      </header>
      <main className={clsx(styles.inner, styles.main)}>
        <div className={styles.columns}>
          <RoadmapColumn
            column="now"
            label="Now"
            note="What we are building now."
          />
          <RoadmapColumn
            column="next"
            label="Next"
            note="What we plan to build next."
          />
          <RoadmapColumn
            column="later"
            label="Later"
            note="Ideas we are exploring. These are not commitments."
          />
        </div>
        <hr className={styles.divider} />
        <section
          className={styles.shippedSection}
          aria-labelledby="roadmap-shipped"
        >
          <h2 id="roadmap-shipped" className={styles.shippedHeading}>
            Recently shipped
          </h2>
          <p className={styles.shippedNote}>
            {shipped.length} epics, most recent first.
          </p>
          <ul className={styles.shippedItems}>
            {shownShipped.map((item) => (
              <li key={item.id}>
                <ItemDetails item={item} />
              </li>
            ))}
          </ul>
          {shipped.length > SHIPPED_SHOWN && (
            <button
              type="button"
              className={styles.showAll}
              onClick={() => setShowAllShipped(!showAllShipped)}
            >
              {showAllShipped ? "Show fewer" : "Show all shipped"}
            </button>
          )}
        </section>
      </main>
      <footer className={styles.disclaimer}>
        <div className={clsx(styles.inner, styles.disclaimerInner)}>
          <p className={styles.disclaimerText}>
            The dates shown are indicative based on today's prioritisation. The
            features and planned dates will likely change. Questions or
            feedback? Email{" "}
            <Link href="mailto:feedback@syntasso.io">feedback@syntasso.io</Link>
          </p>
          <p>
            <Link to="/ske">SKE documentation</Link>
            {" · "}
            <Link to="/ske/releases/">Release notes</Link>
            {" · "}
            <Link href="https://www.syntasso.io">syntasso.io</Link>
          </p>
        </div>
      </footer>
    </Layout>
  );
}
