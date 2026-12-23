import React from 'react'
import Head from '@docusaurus/Head'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import {useDoc, useVersions} from '@docusaurus/plugin-content-docs/client'
import Content from '@theme-original/DocItem/Content'

export default function DocContent(props) {
  const {siteConfig: {url, customFields: {schemaLinks}}} = useDocusaurusContext()
  const {metadata, frontMatter} = useDoc()
  const version = useVersions().find(v => v.name === metadata.version)
  const base = version.path.replace(/\/$/, '') + '/'
  const route = metadata.permalink.replace(/\/$/, '') + '/'
  const md = route === base ? base + 'index.md' : route.slice(0, -1) + '.md'
  const schemas = schemaLinks[metadata.version]?.[metadata.id] || []

  return <>
    {process.env.NODE_ENV === 'production' && !metadata.unlisted &&
      <Head>
        {!frontMatter.previewOutline && <link rel="alternate" type="text/markdown" href={url + md} />}
        {schemas.map(file => <link key={file} rel="describedby" type="application/schema+json"
          href={url + base + 'schemas/' + file} />)}
      </Head>}
    <Content {...props} />
  </>
}
