# SWD 2.9.7 private research archive

These studies accompany the 28 December 2026 preview. The running app and its forecast feed do not read this folder.

## Open an earlier version

| Checkpoint | What to inspect |
| --- | --- |
| [Baseline](https://github.com/tammarjan94/SWD/tree/ca54f80fc72b5ca648aa229392b795dc17fac20b) | Android 2.9.6, web v2 and the original weather engines |
| [Geography](https://github.com/tammarjan94/SWD/tree/dc6e6ee9412d543f50966b6f648c427a6dd49e78) | Central and Eastern Sindh district assignments and grid weights |
| [Seasonal](https://github.com/tammarjan94/SWD/tree/bdcd815d6355f4ce3c277afd249928d3683f3dc1) | The eight forecast areas, issue history and exports |
| [Release preview](https://github.com/tammarjan94/SWD/tree/274fb718204204317ea3efb320de0074adc8e169) | The tested SWD 2.9.7 source before adding this archive |

[CHECKPOINTS.txt](CHECKPOINTS.txt) preserves the names used in the offline Git bundle. The second parent of the archive commit connects the original four commits to the existing GitHub history. The release preview and [the uploaded SWD source](https://github.com/tammarjan94/SWD/tree/20521952da66357d6d34ca8646925f42d28646cf) have the same files and permissions.

## Find the evidence

- [Original review](Reports/01-R53-Original-Review.pdf) covers the frozen May benchmark. Its [source ZIP](../../android/region/provenance/Sindh-R5.3-Handover.zip) remains at the original app path.
- [Calendar study](Research/Sindh-Backtest-2012-2026.zip) and [calendar report](Reports/02-Calendar-2012-2026.pdf) cover the earlier 2012–2026 comparison.
- [Calibration study](Research/Sindh-R53-Calibration-Research.zip) includes the earlier multi-date study. See the [December to May report](Reports/03-R53-December-May.pdf), [calibration report](Reports/04-R53-Calibration.pdf) and [yearly results](Reports/Sindh-R53-Calibration-Years.csv).

The scores are retrospective. The original six-region benchmark does not measure independent performance in the new Central Sindh area. The experimental calibrations remain separate from the forecast engine.

## Verify a restored copy

Run `sha256sum -c SHA256SUMS` inside this folder to check the eight original handover files. For the project checks, follow the [project README](../../README.md) from the repository root.

The recovery check reproduced all 96 TJ Rain 5.6 test packets and retained the 84 protected ERA5 classifications. The independent R5.3 rebuild, provincial replay, issue rollover and saved issue checks passed. The [operating notes](../../ops/OPERATIONS.md) list the reviewed inputs needed for future issues. This archive does not schedule or publish forecasts.
