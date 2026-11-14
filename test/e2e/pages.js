// Stand-in product pages. They copy only what the content script reads (the
// URL shape, the title element and the spec sections), not any store's look.
const shell = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<style>
  body { font: 15px/1.5 Georgia, serif; color: #222; margin: 0; background: #fafafa; }
  main { max-width: 860px; margin: 0 auto; padding: 28px 32px; display: grid; grid-template-columns: 260px 1fr; gap: 28px; }
  .photo { background: #e8e8e8; border-radius: 4px; aspect-ratio: 1; display: grid; place-items: center; color: #888; font: 13px system-ui; }
  h1, #productTitle { font: 600 22px/1.3 system-ui, sans-serif; margin: 0; display: block; }
  .price { font: 600 20px system-ui; margin: 12px 0; }
  table { border-collapse: collapse; font: 14px system-ui; margin-top: 12px; }
  td { padding: 4px 14px 4px 0; border-bottom: 1px solid #e3e3e3; }
  ul { font: 14px system-ui; padding-left: 18px; }
</style></head>
<body><main>${body}</main></body></html>`;

const product = ({ titleTag, title, price, details }) =>
  shell(
    title,
    `<div class="photo">photo</div>
     <div>${titleTag.replace('%', title)}
       <div class="price">${price}</div>
       ${details}
     </div>`,
  );

export const PAGES = {
  'www.amazon.com/dp/B0TESTLAT1': product({
    titleTag: '<div id="titleSection"><h1 id="title"><span id="productTitle">%</span></h1></div>',
    title: 'Dell Latitude 7480 14in Laptop, Core i5-7300U 2.6GHz, 8GB RAM, 256GB SSD, Windows 10 Pro (Renewed)',
    price: '$164.99',
    details: `<div id="productOverview_feature_div"><table>
      <tr><td>Brand</td><td>Dell</td></tr><tr><td>Screen size</td><td>14 inches</td></tr>
      <tr><td>CPU model</td><td>Core i5-7300U</td></tr><tr><td>Operating system</td><td>Windows 10 Pro</td></tr></table></div>`,
  }),
  'www.ebay.com/itm/314159265358': product({
    titleTag: '<h1 class="x-item-title__mainTitle"><span>%</span></h1>',
    title: 'HP Chromebook 11 G5 EE 11.6" Intel Celeron N3060 4GB 16GB eMMC ChromeOS',
    price: 'US $49.00',
    details: `<div class="x-about-this-item"><table><tr><td>Processor</td><td>Intel Celeron N3060</td></tr>
      <tr><td>Model</td><td>HP Chromebook 11 G5 EE</td></tr></table></div>`,
  }),
  'www.ebay.com/itm/271828182845': product({
    titleTag: '<h1 class="x-item-title__mainTitle"><span>%</span></h1>',
    title: 'Acer Chromebook 315 CB315-3H-C19A 15.6" Celeron N4000 4GB 32GB',
    price: 'US $89.00',
    details: '',
  }),
  'www.bestbuy.com/product/hp-14-chromebook/JJGWKPTWJY/sku/6674285': product({
    titleTag: '<div data-component-name="ProductHeader"><h1>%</h1><div><div>Model: 14a-nm0013dx/D4JR7UA#ABA</div><div>SKU: 6674285</div></div></div>',
    title: 'HP - 14" Chromebook - MediaTek Kompanio 540 - 4GB Memory - 64GB eMMC - Modern Gray',
    price: '$179.00',
    details: `<div id="anchor-product-details"><ul id="key-specs-list"><li>Screen Size 14 inches</li>
      <li>Screen Resolution 1366 x 768 (HD)</li></ul></div>`,
  }),
  'www.newegg.com/p/N82E16814137': product({
    titleTag: '<h1 class="product-title">%</h1>',
    title: 'MSI GeForce GTX 1060 6GB GDDR5 PCI Express 3.0 Graphics Card (Refurbished)',
    price: '$79.99',
    details: '<ul class="product-bullets"><li>6GB 192-bit GDDR5</li><li>DisplayPort x3, HDMI, DVI</li></ul>',
  }),
  'www.walmart.com/ip/Google-Pixel-6a/552020': shell(
    'Google Pixel 6a',
    `<div class="photo">photo</div><div id="slot"><div class="price">Loading...</div></div>
     <script>
       // Like a store that renders after load: the title shows up late.
       setTimeout(() => {
         document.getElementById('slot').innerHTML =
           '<h1 id="main-title">Google Pixel 6a 5G 128GB Charcoal Unlocked (Restored)</h1><div class="price">$119.00</div>';
       }, 700);
     </script>`,
  ),
  'www.amazon.com/dp/B0TESTCASE': product({
    titleTag: '<div id="titleSection"><h1 id="title"><span id="productTitle">%</span></h1></div>',
    title: 'Slim Protective Case for iPhone 12 Pro Max, Shockproof Cover',
    price: '$9.99',
    details: '',
  }),
  'www.amazon.com/s': shell('Search', '<h1>Results for "laptop i5-7300U"</h1>'),
};
