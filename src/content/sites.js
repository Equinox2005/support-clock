// Where each store keeps the product title and the spec text. The first
// selector that finds text wins for the title; every detail selector that
// matches is read. `page` tells product pages apart from search results.
globalThis.SUPPORT_CLOCK_SITES = [
  {
    name: 'Amazon',
    host: /(^|\.)amazon\.(com|ca|co\.uk|com\.au|de|fr|it|es|in)$/,
    page: /\/(dp|gp\/product|gp\/aw\/d)\/[A-Z0-9]{10}/,
    title: ['#productTitle', '#title'],
    details: ['#productOverview_feature_div', '#poExpander', '#feature-bullets', '#productDetails_techSpec_section_1', '#productDetails_techSpec_section_2', '#productDetails_detailBullets_sections1', '#tech', '#detailBullets_feature_div'],
  },
  {
    name: 'eBay',
    host: /(^|\.)ebay\.(com|ca|co\.uk|com\.au|de)$/,
    page: /\/itm\//,
    title: ['h1.x-item-title__mainTitle', '.x-item-title h1', 'h1'],
    details: ['[data-testid="x-about-this-item"]', '.x-about-this-item', '.ux-layout-section-evo', '#viTabs_0_is'],
  },
  {
    name: 'Walmart',
    host: /(^|\.)walmart\.(com|ca)$/,
    page: /\/ip\//,
    title: ['h1#main-title', 'h1[itemprop="name"]', 'h1'],
    details: ['[data-testid="product-specifications"]', '#item-product-details', '[data-testid="product-description-content"]'],
  },
  {
    name: 'Best Buy',
    host: /(^|\.)bestbuy\.(com|ca)$/,
    page: /^\/site\/[^/]+\/\d+\.p$|^(\/(en|fr)-ca)?\/produ(ct|it)\/[^/]+\/[A-Za-z0-9]+/,
    title: ['.sku-title h1', 'h1'],
    // The side column repeats the title block once the page is scrolled.
    // Reading that copy too would redraw the panel.
    details: ['[data-component-name="ProductHeader"]:not(aside *)', '#anchor-product-details', '[data-testid="specifications-accordion"]', '.specifications-accordion-wrapper', '.shop-specifications'],
  },
  {
    name: 'Newegg',
    host: /(^|\.)newegg\.(com|ca)$/,
    page: /\/p\/(?!pl(\/|$))[\w-]{6,}/,
    title: ['h1.product-title', 'h1'],
    details: ['.product-bullets', '#product-details .tab-pane', '#product-overview'],
  },
  {
    name: 'Back Market',
    host: /(^|\.)backmarket\.(com|co\.uk|ca|de|fr)$/,
    page: /\/p\//,
    title: ['h1'],
    details: ['[data-test="product-specifications"]', '#technical-specifications', '[data-qa="product-specifications"]'],
  },
  {
    name: 'Swappa',
    host: /(^|\.)swappa\.com$/,
    page: /^\/listing\/view\/|^\/listings\/[a-z0-9-]+/,
    title: ['h1'],
    details: ['#listing_details', '.listing-specs', '#specs'],
  },
];
