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
  month: "long",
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
        <span className={styles.itemTitle}>{item.title}</span>
        {shipped && (
          <span className={styles.itemMeta}>
            Completed {formatDate(item.completed)}
            {" · "}
            {item.releasedIn ?? (
              <Link to="/ske/releases/">See release notes</Link>
            )}
          </span>
        )}
      </summary>
      <div className={styles.itemBody}>
        <Tags item={item} />
        {item.started && (
          <p className={styles.itemMeta}>Started {formatDate(item.started)}</p>
        )}
        {item.userStory && (
          <Section heading="User story">
            <p className={styles.text}>{item.userStory}</p>
          </Section>
        )}
        {item.summary && (
          <Section heading="Summary">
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
                Docs will be published with the release.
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
  note?: string;
}) {
  const items = itemsIn(column);
  return (
    <section
      className={clsx(styles.column, styles[column])}
      aria-labelledby={`roadmap-${column}`}
    >
      <h2 id={`roadmap-${column}`} className={styles.chevron}>
        {label} <span className={styles.count}>{items.length}</span>
      </h2>
      {note && <p className={styles.note}>{note}</p>}
      <ul className={styles.items}>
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
        <div className={styles.headerInner}>
          <h1 className={styles.headerTitle}>Roadmap</h1>
          <p className={styles.headerText}>
            What we have shipped, are building and are planning next for
            Syntasso Kratix Enterprise.
          </p>
        </div>
      </header>
      <main className={styles.main}>
        <p className={styles.updated}>
          Last updated {formatDate(roadmap.syncedAt)}
        </p>
        <div className={styles.columns}>
          <RoadmapColumn column="now" label="Now" />
          <RoadmapColumn column="next" label="Next" />
          <RoadmapColumn
            column="later"
            label="Later"
            note="Ideas we are exploring. These are not commitments."
          />
        </div>
        <section className={styles.shippedSection} aria-labelledby="roadmap-shipped">
          <h2 id="roadmap-shipped" className={styles.shippedHeading}>
            Recently shipped
          </h2>
          <ul className={styles.items}>
            {shownShipped.map((item) => (
              <li key={item.id}>
                <ItemDetails item={item} />
              </li>
            ))}
          </ul>
          {shipped.length > SHIPPED_SHOWN && (
            <button
              type="button"
              className="button button--secondary"
              onClick={() => setShowAllShipped(!showAllShipped)}
            >
              {showAllShipped ? "Show fewer" : "Show all shipped"}
            </button>
          )}
        </section>
      </main>
    </Layout>
  );
}
