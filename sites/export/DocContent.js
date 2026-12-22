import React, {useState} from 'react'
import Head from '@docusaurus/Head'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import {useDoc, useVersions} from '@docusaurus/plugin-content-docs/client'
import Content from '@theme-original/DocItem/Content'
import {markdown} from './markdown.cjs'

export default function DocContent(props) {
  const {siteConfig: {url, customFields: {product}}} = useDocusaurusContext()
  const {metadata, frontMatter} = useDoc()
  const version = useVersions().find(v => v.name === metadata.version)
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState('')
  const [error, setError] = useState(false)
  const base = version.path.replace(/\/$/, '') + '/'
  const route = metadata.permalink.replace(/\/$/, '') + '/'
  const md = route === base ? base + 'index.md' : route.slice(0, -1) + '.md'
  const built = process.env.NODE_ENV === 'production'

  async function copy() {
    let text
    try {
      setError(false)
      text = markdown(document.querySelector('article .markdown'), {
        title: metadata.title, product, version: metadata.version, url: url + route,
      })
      await navigator.clipboard.writeText(text)
      setFallback('')
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      if (text) setFallback(text)
      else setError(true)
    }
  }

  return <>
    {built && !frontMatter.previewOutline &&
      <Head><link rel="alternate" type="text/markdown" href={url + md} /></Head>}
    <div className="docs-exports">
      <button type="button" className="button button--outline button--primary button--sm" onClick={copy} aria-live="polite">
        {copied ? 'Copied' : 'Copy as Markdown'}
      </button>
      {built && <>
        {!frontMatter.previewOutline && <a href={md} download>Markdown</a>}
        <a href={base + 'schemas/index.json'} target="_blank" rel="noreferrer">API schemas</a>
        <a href={base + 'docs.tar.gz'} download={product + '-' + (product === 'kratix' ? 'latest' : version.label) + '.tar.gz'}>Download docs</a>
      </>}
    </div>
    {error && <p role="alert">Could not convert this page to Markdown.</p>}
    {fallback && <textarea aria-label="Markdown to copy" readOnly value={fallback} rows={8}
      onFocus={e => e.target.select()} autoFocus style={{width: '100%'}}/>}
    <Content {...props} />
  </>
}
