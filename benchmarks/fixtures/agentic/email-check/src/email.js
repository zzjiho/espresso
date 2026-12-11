// Loose email check: local@domain.tld, no spaces.
function isEmail(s) {
  return /^[^@\s]+@[^@\s]+$/.test(s);
}

module.exports = { isEmail };
