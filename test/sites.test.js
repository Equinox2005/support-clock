import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../src/content/sites.js';

// Listing paths that should get a scan, and search or category paths that should not.
const PATHS = {
  Amazon: [['/dp/B08N5WRWNW', '/Dell-Latitude-7480-Renewed/dp/B07Q4T8K2M/ref=sr_1_3', '/gp/product/B08N5WRWNW'], ['/s', '/gp/cart/view.html']],
  eBay: [['/itm/314159265358'], ['/sch/i.html']],
  Walmart: [['/ip/Google-Pixel-6a/552020'], ['/search']],
  'Best Buy': [
    ['/site/hp-14-chromebook/6501234.p', '/product/hp-14-chromebook/JJGCQ8XY2K', '/product/hp-14-chromebook/JJGCQ8XY2K/sku/6612345', '/en-ca/product/acer-chromebook-315/17158889', '/fr-ca/produit/portable-chromebook-315/17158889'],
    ['/site/searchpage.jsp', '/en-ca/search', '/en-ca/product-sellers/acer/17158889'],
  ],
  Newegg: [['/p/N82E16814137', '/msi-geforce-gtx-1060/p/N82E16814137429'], ['/p/pl']],
  'Back Market': [['/en-us/p/iphone-xr-64-gb/0e5d1a3c-7f1c-4b0e-9d6b-2f3c1a7b9e10'], ['/en-us/search']],
  Swappa: [['/listing/view/LZAB12345', '/listings/google-pixel-6a'], ['/listings', '/']],
};

test('store URL patterns tell listings from search pages', () => {
  for (const site of globalThis.SUPPORT_CLOCK_SITES) {
    const [listings, others] = PATHS[site.name];
    for (const path of listings) assert.ok(site.page.test(path), `${site.name} ${path} should be a listing`);
    for (const path of others) assert.ok(!site.page.test(path), `${site.name} ${path} should not be a listing`);
  }
});
