# 日本の受験・試験会場マップ（2026年1月〜2026年2月）

2026年1月〜2月に実施される日本全国の受験・試験会場を地図上で可視化したウェブアプリケーションです。日付や学校種別でフィルタリングでき、各会場の詳細情報を確認できます。

## Live Site
https://kashiwa.co-place.com/cmap/examap/

## データ

座標値付きデータは `webmap/data/` 配下にGeoJSONとFlatGeobuf形式で保存されています。

## データソース・クレジット

- **試験日程データ**: [bakumon1107/exam_date](https://github.com/bakumon1107/exam_date) (CC0-1.0 License)
- **ジオコーディング**: [東京大学空間情報科学研究センター CSISアドレスマッチングサービス](https://geocode.csis.u-tokyo.ac.jp/)
- **地図タイル**: [OpenStreetMap Japan](https://tile.openstreetmap.jp/)
- **地図ライブラリ**: [MapLibre GL JS](https://maplibre.org/)
- **空間演算**: [Turf.js](https://turfjs.org/)

## ライセンス

このプロジェクトのコードとデータのライセンスは下記の通りです：

- **コード（HTML/CSS/JavaScript）**: MIT License
- **データ（GeoJSON/FlatGeobuf）**: CC0-1.0（パブリックドメイン）

データは自由に使用できます。クレジット表記は不要ですが、元データ提供者（bakumon1107、CSIS）への謝辞を推奨します。

詳細は [LICENSE](LICENSE) ファイルをご確認ください。
