// Keep server and static-browser data parsing on the same path.
const { SOURCES, loadCoappearances } = require("../js/coappearance-data.js");
module.exports = { loadCoappearances, SOURCES };
