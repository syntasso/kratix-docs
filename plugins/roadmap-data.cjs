const fs = require('node:fs');
const path = require('node:path');

// The real roadmap data is never committed here: the deploy fetches it from
// the private roadmap repository into src/data/roadmap.json. Without it, the
// page is built from the invented sample.
function roadmapDataPath(siteDir) {
  const real = path.join(siteDir, 'src/data/roadmap.json');
  return fs.existsSync(real) ? real : path.join(siteDir, 'src/data/roadmap.sample.json');
}

function roadmapData(context) {
  return {
    name: 'roadmap-data',
    configureWebpack(config) {
      const data = roadmapDataPath(context.siteDir);
      // Webpack's persistent cache does not notice an alias change, so a
      // build after the real file appears could still show the sample.
      if (config.cache && config.cache.version !== undefined) {
        config.cache.version += '-' + path.basename(data);
      }
      return {resolve: {alias: {'@roadmap/data': data}}};
    },
  };
}

module.exports = roadmapData;
module.exports.roadmapDataPath = roadmapDataPath;
