// Formats a Date as YYYY-MM-DD in local time.
function formatDate(d) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

module.exports = { formatDate };
