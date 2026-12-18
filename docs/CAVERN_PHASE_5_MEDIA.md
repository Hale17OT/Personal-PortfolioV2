# Phase 5 film sources

The nine destinations share seven silent films. CV and Experience open documents. Keep the cauldron unselected until a visitor chooses an ingredient or opens a direct link.

The [scrying production notes](CAVERN_SCRYING.md) identify the original recordings and animations. The Phase 5 additions are JPEG stills and English WebVTT descriptions derived from those exact cuts. Each asset uses the project ID under `cavern-public/films/`. These are descriptions of visible actions and text. There is no spoken dialogue.

| ID | Source | Poster time | Duration |
| --- | --- | ---: | ---: |
| movn | Local Movn frontend, services and first quote step | 2 s | 17.20 s |
| shoptr | Inventory diagram | 2 s | 12 s |
| checklist-app | Mobile checklist diagram | 6 s | 12 s |
| power-platform | Workflow diagram | 6 s | 12 s |
| folder-icon-generator | Local web export, folder customization and PNG export | 6 s | 16.23 s |
| power-canvas | Generated app, synthetic project data | 7 s | 16.20 s |
| ninth | Sports analytics diagram | 2 s | 12 s |

Use the existing three cavern recordings. No new screen capture is claimed in this pass. For ShopTR, Safety Checklist, Power Platform and NINTH the supplied cavern set has diagrams only. Keep them identified as animated overviews until a cleared build or owner recording can replace each one. Keep legacy TV assets out of the cavern.

To refresh a still, run the following from the repository root, substituting the project ID and time from the table.

```powershell
ffmpeg -ss 2 -i cavern-public/films/movn.mp4 -frames:v 1 -q:v 3 cavern-public/films/movn.jpg
```

When replacing a film, retime its companion VTT against the new cut and update the source entry above. Keep the scroll readable when playback fails. Publication and external redistribution remain outside this phase.
