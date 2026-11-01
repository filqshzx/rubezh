# Портреты лидеров (служебные скрипты)

Этими скриптами собраны `src/portraits/*.jpg`, `src/portraits/ATTRIBUTION.txt` и `src/leaders_data.js`.
В игре они не используются — нужны только для пересборки портретов.

Порядок (Python 3, `opencv-python`, `Pillow`; запускать из этой папки):

1. `wd_query.py`, `wd_query2.py`, `wd_query3.py`, `wd_special.py` — запросы к Wikidata: главы государств и правительств
   на 2022 год и их преемники (`wd/heads.json`, `wd/p39.json`, `wd/special.json`). Общие функции — `wdlib.py`, `wd_api.py`.
2. `combine.py`, `curate.py`, `build_table.py` — сведение с кодами стран игры (`src/geo.js`), ручная чистка → `wd/curated.json`.
3. `fetch_ent.py` → `wd/persons.json`; `fetch_img.py`, `fetch_img2.py` — фото с Wikimedia Commons и лицензии (`wd/imgmeta.json`).
4. `crop.py` — кадрирование по лицу (детектор YuNet из OpenCV Zoo: положить `models/yunet.onnx`), 180×224.
5. `build_leaders.py` → `src/leaders_data.js`; `gen_portraits.py` — копирование в `src/portraits/` и `ATTRIBUTION.txt`.
6. `sheet.py`, `sheet2.py` — контактные листы для ручной проверки.

В `wd/` лежат итоговые выборки (кто, какие фото, лицензии), чтобы пересборка не зависела от изменений Wikidata.
Пути к репозиторию в скриптах заданы как `/data/rz` — поправьте под себя.
Все фото — свободные лицензии Wikimedia Commons; авторы и лицензии перечислены в `src/portraits/ATTRIBUTION.txt`.
