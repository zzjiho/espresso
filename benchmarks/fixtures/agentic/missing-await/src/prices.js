const PRICES = { apple: 3, pear: 4, fig: 5 };

async function getPrice(id) {
  await new Promise((resolve) => setTimeout(resolve, 1));
  if (!(id in PRICES)) throw new Error(`unknown item: ${id}`);
  return PRICES[id];
}

module.exports = { getPrice };
