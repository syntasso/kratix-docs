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
    configureWebpack() {
      return {resolve: {alias: {'@roadmap/data': roadmapDataPath(context.siteDir)}}};
    },
  };
}

module.exports = roadmapData;
module.exports.roadmapDataPath = roadmapDataPath;
