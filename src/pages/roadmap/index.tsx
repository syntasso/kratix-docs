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
      width="18"
      height="18"
      aria-hidden="true"
    >
      <path
        d="M2.5 5.5 8 11l5.5-5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function InfoIcon({ text }: { text: string }) {
  return (
    <span className={styles.info} title={text} role="img" aria-label={text}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" />
        <path d="M8 7v4.5M8 4.5v1" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    </span>
  );
}

function Meta({ label, children }) {
  return (
    <span className={styles.metaPart}>
      {label} <strong>{children}</strong>
    </span>
  );
}

function Section({ heading, children }) {
  return (
    <div className={styles.section}>
      <h4 className={styles.sectionHeading}>{heading}</h4>
      {children}
    </div>
  );
}

function Tags({ item }: { item: RoadmapItem }) {
  const tags = [
    ...(item.products ?? []).map((product) => ["product", product]),
    ...(item.releaseLevel ? [["level", item.releaseLevel]] : []),
  ];
  if (tags.length === 0) {
    return null;
  }
  return (
    <ul className={styles.tags}>
      {tags.map(([kind, tag]) => (
        <li key={`${kind}-${tag}`} className={styles.tag}>
          {tag}
        </li>
      ))}
    </ul>
  );
}

function ItemDetails({ item }: { item: RoadmapItem }) {
  const shipped = item.column === "shipped";
  return (
    <details id={item.id} className={clsx(styles.item, styles[item.column])}>
      <summary className={styles.itemSummary}>
        <span className={styles.itemHeading}>
          <span className={styles.itemTitle}>{item.title}</span>
          {item.started && (
            <span className={styles.itemMeta}>
              <Meta label="Started">{formatDate(item.started)}</Meta>
            </span>
          )}
          {shipped && (
            <span className={styles.itemMeta}>
              <Meta label="Completed">{formatDate(item.completed)}</Meta>
              <Meta label="Released in">
                {item.releasedIn ?? (
                  <Link to="/ske/releases/">See release notes</Link>
                )}
              </Meta>
            </span>
          )}
        </span>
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
          <Section heading="Announcement">
            <Link href={item.announcement}>Read the announcement</Link>
          </Section>
        )}
        {isWebLink(item.docs) ? (
          <Section heading="Technical docs">
            <Link href={item.docs}>Read the docs</Link>
          </Section>
        ) : (
          !shipped && (
            <Section heading="Technical docs">
              <p className={styles.text}>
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
      <h2 id={`roadmap-${column}`} className={styles.chevron}>
        <span className={styles.chevronLabel}>{label}</span>
        <InfoIcon text={note} />
        <span className={styles.count}>{items.length}</span>
      </h2>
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
        <div className={styles.inner}>
          <h1 className={styles.headerTitle}>
            Syntasso Kratix Enterprise roadmap
          </h1>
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
          <div className={styles.disclaimerText}>
            <p className={styles.disclaimerNote}>
              The dates shown are indicative based on today's prioritisation. The
              features and planned dates will likely change. Questions or
              feedback? Email feedback@syntasso.io
            </p>
            <p className={styles.updated}>
              Last updated {formatDate(roadmap.syncedAt)}
            </p>
          </div>
          <p className={styles.disclaimerLinks}>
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
