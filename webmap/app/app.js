// グローバル変数
let map;
let geojsonData;
let allDates = new Set();
let circleRadius = 500; // 初期値500m

// 学校種別ごとの色設定
const schoolColors = {
    '中学校': '#3498db',
    '高等学校': '#2ecc71',
    '大学': '#e74c3c',
    'default': '#95a5a6'
};

// 日付フォーマット関数
function formatDate(dateString) {
    if (!dateString) return '';
    
    // ISO形式やスラッシュ区切りなど様々な形式に対応
    const date = new Date(dateString);
    
    // 無効な日付の場合は元の文字列を返す
    if (isNaN(date.getTime())) {
        // YYYY/MM/DD形式の場合はYYYY-MM-DDに変換
        if (dateString.includes('/')) {
            const parts = dateString.split('/');
            if (parts.length === 3) {
                return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
            }
        }
        return dateString;
    }
    
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    return `${year}-${month}-${day}`;
}

// 地図の初期化
async function initMap() {
    // まずデータを読み込む
    await loadGeoJSON();
    
    // データ読み込み後に地図を初期化
    map = new maplibregl.Map({
        container: 'map',
        style: 'https://tile.openstreetmap.jp/styles/osm-bright-ja/style.json',
        center: [139.6917, 35.6895],
        zoom: 7,
        maxZoom: 18,
        minZoom: 5,
        attributionControl: false,
    });

    // カスタム属性コントロールを追加
    const attCntl = new maplibregl.AttributionControl({
        customAttribution: '<a href="https://github.com/bakumon1107/exam_date" target="_blank">[bakumon1107]</a>の情報に基づき<a href="https://geocode.csis.u-tokyo.ac.jp/home/csv-admatch/" target="_blank">[CSISアドレスマッチングサービス]</a>を用いて座標値を付与し、作成者が独自に加工（<a href="https://github.com/sanskruthiya/examap" target="_blank">GitHub</a> | <a href="https://form.run/@party--1681740493" target="_blank">問合せ</a> )',
        compact: true
    });
    map.addControl(attCntl, 'bottom-right');

    // 現在地表示コントロールを追加
    const geolocateControl = new maplibregl.GeolocateControl({
        positionOptions: {
            enableHighAccuracy: true
        },
        trackUserLocation: true,
        showUserHeading: true
    });
    map.addControl(geolocateControl, 'bottom-right');
    
    // スケールコントロールを追加
    map.addControl(new maplibregl.ScaleControl({
        maxWidth: 200,
        unit: 'metric'
    }), 'bottom-left');

    map.on('load', () => {
        // データソースとレイヤーの追加
        addMapLayers();
        
        // イベントリスナーの設定
        setupEventListeners();
        
        // 初期表示
        updateDisplay();
        
        // ローディング画面を非表示
        setTimeout(() => {
            hideLoadingScreen();
        }, 300);
        
        // ジオロケーションヒントを表示
        showGeolocationHint();
    });
}

// ジオロケーションヒントを表示してフェードアウト
function showGeolocationHint() {
    const hint = document.getElementById('geolocation-hint');
    if (hint) {
        // 10秒後にフェードアウト開始
        setTimeout(() => {
            hint.classList.add('hidden');
            // フェードアウト完了後に要素を削除
            setTimeout(() => {
                hint.remove();
            }, 500);
        }, 10000);
    }
}

// 進捗バーの更新
function updateProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    const progressBar = document.getElementById('progress-bar');
    const progressText = document.getElementById('progress-text');
    
    if (progressBar && progressText) {
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `${percentage}% (${current.toLocaleString()} / ${total.toLocaleString()}件)`;
    }
}

// ローディング画面を非表示
function hideLoadingScreen() {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
        loadingScreen.classList.add('hidden');
        setTimeout(() => {
            loadingScreen.style.display = 'none';
        }, 500);
    }
}

// FlatGeobufデータの読み込み
async function loadGeoJSON() {
    try {
        const response = await fetch('./data/data.fgb');
        const contentLength = response.headers.get('content-length');
        
        // FlatGeobufをGeoJSONに変換
        const features = [];
        let featureCount = 0;
        const estimatedTotal = contentLength ? Math.floor(contentLength / 100) : 1000; // 概算
        
        for await (const feature of flatgeobuf.deserialize(response.body)) {
            features.push(feature);
            featureCount++;
            
            // 日付の抽出
            if (feature.properties.日付) {
                allDates.add(feature.properties.日付);
            }
            
            // 50件ごとに進捗を更新（より滑らかに）
            if (featureCount % 50 === 0) {
                updateProgress(featureCount, Math.max(featureCount, estimatedTotal));
            }
        }
        
        // 最終進捗を100%に
        updateProgress(featureCount, featureCount);
        
        geojsonData = {
            type: 'FeatureCollection',
            features: features
        };
        
        console.log(`FlatGeobufから${features.length}件のデータを読み込みました`);
        
        // 日付フィルターの設定
        populateDateFilter();
        
    } catch (error) {
        console.error('FlatGeobufの読み込みエラー:', error);
        hideLoadingScreen();
        alert('データの読み込みに失敗しました。');
    }
}

// 日付フィルターの設定
function populateDateFilter() {
    const dateFilter = document.getElementById('date-filter');
    const sortedDates = Array.from(allDates).sort();
    
    sortedDates.forEach(date => {
        const option = document.createElement('option');
        option.value = date;
        option.textContent = formatDate(date);
        dateFilter.appendChild(option);
    });
}

// 地図レイヤーの追加
function addMapLayers() {
    // 1km円のレイヤー
    map.addSource('circles', {
        type: 'geojson',
        data: {
            type: 'FeatureCollection',
            features: []
        }
    });

    map.addLayer({
        id: 'circles-fill',
        type: 'fill',
        source: 'circles',
        paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': 0.15
        }
    });

    map.addLayer({
        id: 'circles-outline',
        type: 'line',
        source: 'circles',
        paint: {
            'line-color': ['get', 'color'],
            'line-width': 2,
            'line-opacity': 0.5
        }
    });

    // POIポイントのレイヤー
    map.addSource('pois', {
        type: 'geojson',
        data: {
            type: 'FeatureCollection',
            features: []
        }
    });

    map.addLayer({
        id: 'pois-layer',
        type: 'circle',
        source: 'pois',
        paint: {
            'circle-radius': [
                'interpolate',
                ['linear'],
                ['zoom'],
                5, 3,
                10, 6,
                15, 10
            ],
            'circle-color': ['get', 'color'],
            'circle-stroke-width': 1,
            'circle-stroke-color': '#ffffff',
            'circle-opacity': 0.9
        }
    });

    // ホバー効果
    map.on('mouseenter', 'pois-layer', () => {
        map.getCanvas().style.cursor = 'pointer';
    });

    map.on('mouseleave', 'pois-layer', () => {
        map.getCanvas().style.cursor = '';
    });

    // クリックイベント
    map.on('click', 'pois-layer', (e) => {
        const feature = e.features[0];
        const props = feature.properties;
        const coordinates = feature.geometry.coordinates.slice(); // POIの座標を取得
        
        // POIの位置を地図の中心に移動
        map.flyTo({
            center: coordinates,
            zoom: Math.max(map.getZoom(), 12), // 現在のズームレベルか12のうち大きい方
            duration: 1000 // 1秒かけてスムーズに移動
        });
        
        const popupContent = `
            <div class="popup-content">
                <h4>${props.学校名 || '-'}</h4>
                <p><strong>日付:</strong> ${props.日付 ? formatDate(props.日付) : '-'}</p>
                <p><strong>学校種:</strong> ${props.学校種 || '-'}</p>
                <p><strong>試験名:</strong> ${props.試験名 || '-'}</p>
                <p><strong>試験地:</strong> ${props.試験地 || '-'}</p>
                <p><strong>住所:</strong> ${props.住所 || '-'}</p>
                ${props.時間 ? `<p><strong>時間:</strong> ${props.時間}</p>` : ''}
            </div>
        `;
        
        new maplibregl.Popup()
            .setLngLat(coordinates)
            .setHTML(popupContent)
            .addTo(map);
    });
}

// フィルタリングされたデータの取得
function getFilteredFeatures() {
    const dateFilter = document.getElementById('date-filter').value;
    
    // チェックされている学校種を取得
    const checkedSchoolTypes = Array.from(
        document.querySelectorAll('.school-type-checkbox:checked')
    ).map(cb => cb.value);
    
    // 定義されている学校種
    const definedSchoolTypes = ['中学校', '高等学校', '大学'];
    
    return geojsonData.features.filter(feature => {
        const props = feature.properties;
        
        // 日付フィルター
        if (dateFilter !== 'all' && props.日付 !== dateFilter) {
            return false;
        }
        
        // 学校種フィルター
        const schoolType = props.学校種;
        
        // 定義されている学校種の場合
        if (definedSchoolTypes.includes(schoolType)) {
            if (!checkedSchoolTypes.includes(schoolType)) {
                return false;
            }
        } else {
            // その他の学校種の場合
            if (!checkedSchoolTypes.includes('その他')) {
                return false;
            }
        }
        
        return true;
    });
}

// 表示の更新
function updateDisplay() {
    const filteredFeatures = getFilteredFeatures();
    const showCircles = circleRadius > 0; // 半径が0より大きい場合のみ表示
    
    // POIポイントの更新
    const poisFeatures = filteredFeatures.map(feature => {
        const schoolType = feature.properties.学校種;
        const color = schoolColors[schoolType] || schoolColors.default;
        
        return {
            ...feature,
            properties: {
                ...feature.properties,
                color: color
            }
        };
    });
    
    map.getSource('pois').setData({
        type: 'FeatureCollection',
        features: poisFeatures
    });
    
    // 範囲円の生成と更新（半径は動的に変更可能）
    if (showCircles) {
        const circleFeatures = filteredFeatures.map(feature => {
            const schoolType = feature.properties.学校種;
            const color = schoolColors[schoolType] || schoolColors.default;
            
            // Turf.jsで円を生成（スライダーで設定された半径を使用）
            const center = feature.geometry.coordinates;
            const radius = circleRadius / 1000; // mをkmに変換
            const circle = turf.circle(center, radius, {
                steps: 64,
                units: 'kilometers'
            });
            
            circle.properties = {
                ...feature.properties,
                color: color
            };
            
            return circle;
        });
        
        map.getSource('circles').setData({
            type: 'FeatureCollection',
            features: circleFeatures
        });
    } else {
        map.getSource('circles').setData({
            type: 'FeatureCollection',
            features: []
        });
    }
    
    // 表示件数の更新
    document.getElementById('visible-count').textContent = filteredFeatures.length;
}

// イベントリスナーの設定
function setupEventListeners() {
    document.getElementById('date-filter').addEventListener('change', updateDisplay);
    
    // 半径スライダー
    const radiusSlider = document.getElementById('radius-slider');
    const radiusValue = document.getElementById('radius-value');
    
    radiusSlider.addEventListener('input', (e) => {
        circleRadius = parseInt(e.target.value);
        radiusValue.textContent = circleRadius;
        updateDisplay();
    });
    
    // 学校種チェックボックス
    document.querySelectorAll('.school-type-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', updateDisplay);
    });
    
    // メニュー開閉ボタン
    const collapseButton = document.getElementById('collapse-button');
    const controls = document.getElementById('controls');
    
    if (collapseButton) {
        collapseButton.addEventListener('click', () => {
            controls.classList.toggle('collapsed');
            const icon = collapseButton.querySelector('.collapse-icon');
            icon.textContent = controls.classList.contains('collapsed') ? '+' : '−';
        });
    }
}

// 初期化
initMap();
