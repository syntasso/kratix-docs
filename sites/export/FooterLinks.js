import React from 'react'
import {useActiveVersion} from '@docusaurus/plugin-content-docs/client'
import LinkItem from '@theme/Footer/LinkItem'

const resources = [
  ['Download docs', 'docs.tar.gz'],
  ['JSON schemas', 'schemas/index.json'],
  ['llms.txt', 'llms.txt'],
  ['llms-full.txt', 'llms-full.txt'],
]

export default function VersionedFooterLinks({links}) {
  const version = useActiveVersion()
  const base = version && version.path.replace(/\/$/, '') + '/'
  return (
    <div className="row footer__links">
      {links.map(({title, items}) => (
        <div key={title} className="col footer__col">
          <div className="footer__title">{title}</div>
          <ul className="footer__items clean-list">
            {items.map(item => (
              <li key={item.label} className="footer__item"><LinkItem item={item} /></li>
            ))}
          </ul>
        </div>
      ))}
      {/* These static files are generated after routing. Use ordinary browser links. */}
      {base && process.env.NODE_ENV === 'production' && (
        <div className="col footer__col">
          <div className="footer__title">Developer resources</div>
          <ul className="footer__items clean-list">
            {resources.map(([label, file]) => (
              <li key={file} className="footer__item">
                <a className="footer__link-item" href={base + file} download={file === 'docs.tar.gz'}>{label}</a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
