# Support Clock

A Chrome extension that tells you, on the listing itself, when a used or refurbished device stops getting updates.

![A refurbished laptop listing with the Support Clock panel under the title](docs/laptop.png)

Refurbished and used listings almost never say this, and it's easy to miss. Amazon Renewed [has sold PCs that can't run Windows 11](https://www.techlicious.com/blog/amazon-renewed-has-been-selling-obsolete-pcs-that-cant-run-windows-11/) without a word about it, and Chromebooks keep selling after Google has stopped updating them. The dates are all public, just scattered across vendor pages nobody checks before buying.

## What it checks

| Device | Shows | Data |
|---|---|---|
| Windows laptops and desktops | Whether the processor is on Microsoft's Windows 11 list. If not, when Windows 10 updates end (Oct 12, 2027 with Extended Security Updates). | Microsoft's [supported processor lists](https://learn.microsoft.com/en-us/windows-hardware/design/minimum/windows-processor-requirements) for Intel, AMD and Qualcomm |
| Chromebooks | The month Google stops sending ChromeOS updates, or the range when the listing doesn't pin down the model | Google's [Auto Update policy](https://support.google.com/chrome/a/answer/6220366) |
| iPhone, Pixel, Galaxy phones | When security updates end, or whether the iPhone still gets iOS updates | [endoflife.date](https://endoflife.date) |
| NVIDIA graphics cards | Whether the card still gets Game Ready drivers, security fixes only (GTX 900 and 10 series until Oct 2028), or nothing | NVIDIA's support announcements |

It runs on product pages at Amazon, eBay, Walmart, Best Buy, Newegg, Back Market and Swappa. The panel always names the model it matched, so you can tell when it guessed wrong. Click a line for the details and the source.

The popup has a lookup box for checking a model by hand (`i5-7300U`, `Pixel 6`, `HP Chromebook 11 G5 EE`) and a setting to hide the panel unless something needs attention.

![The popup looking up a Pixel 6a](docs/popup.png)

Everything runs locally. The data ships with the extension, there's no server, and the only permission is `storage`.

## How matching works

- Processors. Microsoft lists Intel chips by series ("8th Generation Core i5 Processors") and most AMD and Qualcomm chips by model. `src/lib/windows.js` reads a processor out of the title or spec table and turns it into the key the list uses. It handles model numbers like `i5-8350U`, phrases like "i7 8th Gen", Core Ultra, Celeron, Pentium, Xeon, Ryzen, Athlon and Snapdragon. A chip that isn't on the list but is newer than everything the list leaves out shows as "likely supported" instead of a false alarm.
- Chromebooks. A model code in the listing (`CB315-3H-C19A`, `14a-na0012dx`) is the strongest signal. Without one, every word of Google's model name has to be in the title. When several models fit, the panel shows the date range and lists them.
- Phones. The earliest model name in the title wins, and the longer name breaks a tie, so "Galaxy S21 Ultra" isn't read as "Galaxy S21".
- Accessory listings ("Case for iPhone 12", "Charger for HP Chromebook 14") and Macs are skipped.

## Install

Not on the Chrome Web Store yet. To load it:

1. Clone this repo.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click **Load unpacked** and pick the repo folder.

## Development

```bash
npm test              # unit tests (Node 22+, no dependencies)
npm run e2e           # loads the extension into headless Chrome against stand-in store pages
npm run data          # re-downloads the vendor data into data/
npm run live          # opens real listings in a Chrome window and reports what the panel shows
```

`npm run e2e -- --screenshots docs` regenerates the screenshots above. A weekly GitHub workflow runs `npm run data` and commits any changes, so the dates stay current.

## Not covered yet

- Macs. Apple's macOS compatibility is per model year, which listings rarely state cleanly.
- AMD Radeon graphics cards.
- Store layouts change. If a site stops showing the panel, its selectors are in `src/content/sites.js`.

## License

MIT
