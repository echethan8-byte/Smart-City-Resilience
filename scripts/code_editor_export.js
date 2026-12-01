/***************************************************************
 PROJECT: PRJ-20
 SMART CITY RESILIENCE:
 SPATIO-TEMPORAL DYNAMICS OF GREEN SPACES AND URBAN HEAT ISLANDS

 STUDY CITIES:
 1. Bengaluru
 2. Delhi
 3. Pune

 YEARS:
 2005, 2010, 2015, 2020, 2025, 2026 YTD

 INDICES:
 1. LST  - Land Surface Temperature (Celsius)
 2. NDVI - Normalized Difference Vegetation Index
 3. NDBI - Normalized Difference Built-up Index

 SATELLITE:
 Landsat 5, Landsat 7, Landsat 8, Landsat 9
 Collection 2, Level 2, Surface Reflectance + Surface Temperature

 OUTPUT:
 Original GeoTIFF + Colour GeoTIFF + Feature Table
***************************************************************/


// =============================================================
// 1. STUDY AREA BOUNDARIES
// =============================================================

var bangalore = ee.FeatureCollection(
  'projects/paytm-509107/assets/BANGALORE'
);

var delhi = ee.FeatureCollection(
  'projects/paytm-509107/assets/Delhi_Boundary'
);

var pune = ee.FeatureCollection(
  'projects/paytm-509107/assets/PUNE'
);


// Convert boundaries into geometries

var cities = [
  {
    name: 'Bengaluru',
    id: 'bengaluru',
    geometry: bangalore.geometry()
  },
  {
    name: 'Delhi',
    id: 'delhi',
    geometry: delhi.geometry()
  },
  {
    name: 'Pune',
    id: 'pune',
    geometry: pune.geometry()
  }
];


// Display boundaries

Map.addLayer(
  bangalore.style({
    color: 'red',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Bengaluru Boundary'
);

Map.addLayer(
  delhi.style({
    color: 'blue',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Delhi Boundary'
);

Map.addLayer(
  pune.style({
    color: 'green',
    fillColor: '00000000',
    width: 2
  }),
  {},
  'Pune Boundary'
);

print('Bengaluru boundary features:', bangalore.size());
print('Delhi boundary features:', delhi.size());
print('Pune boundary features:', pune.size());


// =============================================================
// 2. ANALYSIS SETTINGS
// =============================================================

var years = [2005, 2010, 2015, 2020, 2025, 2026];

var exportFolder = 'PRJ20_GEE_Results';

var exportScale = 30;

// Set true to create Google Drive export tasks.
// Set false if you only want to display maps.

var EXPORT_ALL = true;

// 2026 analysis ends at the current date.
// Change this if you want a fixed cutoff date.

var today = new Date();
var currentYear = today.getFullYear();


// =============================================================
// 3. LANDSAT CLOUD MASKING
// =============================================================

function maskLandsat(image) {

  var qa = image.select('QA_PIXEL');

  // Mask fill, dilated cloud, cirrus, cloud,
  // cloud shadow and snow.

  var mask = qa.bitwiseAnd(parseInt('111111', 2)).eq(0);

  // Remove radiometrically saturated pixels.

  var saturationMask = image.select('QA_RADSAT').eq(0);

  return image.updateMask(mask)
              .updateMask(saturationMask);
}


// =============================================================
// 4. LANDSAT 5 AND LANDSAT 7 PROCESSING
// =============================================================

function processL57(image) {

  image = maskLandsat(image);

  // Surface reflectance scaling

  var optical = image.select(
    ['SR_B3', 'SR_B4', 'SR_B5'],
    ['RED', 'NIR', 'SWIR1']
  ).multiply(0.0000275).add(-0.2);

  var red = optical.select('RED');
  var nir = optical.select('NIR');
  var swir = optical.select('SWIR1');

  // NDVI

  var ndvi = nir.subtract(red)
    .divide(nir.add(red))
    .rename('NDVI');

  // NDBI

  var ndbi = swir.subtract(nir)
    .divide(swir.add(nir))
    .rename('NDBI');

  // Surface temperature: Kelvin to Celsius

  var lst = image.select('ST_B6')
    .multiply(0.00341802)
    .add(149.0)
    .subtract(273.15)
    .rename('LST');

  return lst.addBands(ndvi)
            .addBands(ndbi)
            .copyProperties(image, ['system:time_start']);
}


// =============================================================
// 5. LANDSAT 8 AND LANDSAT 9 PROCESSING
// =============================================================

function processL89(image) {

  image = maskLandsat(image);

  // Surface reflectance scaling

  var optical = image.select(
    ['SR_B4', 'SR_B5', 'SR_B6'],
    ['RED', 'NIR', 'SWIR1']
  ).multiply(0.0000275).add(-0.2);

  var red = optical.select('RED');
  var nir = optical.select('NIR');
  var swir = optical.select('SWIR1');

  // NDVI

  var ndvi = nir.subtract(red)
    .divide(nir.add(red))
    .rename('NDVI');

  // NDBI

  var ndbi = swir.subtract(nir)
    .divide(swir.add(nir))
    .rename('NDBI');

  // Surface temperature: Kelvin to Celsius

  var lst = image.select('ST_B10')
    .multiply(0.00341802)
    .add(149.0)
    .subtract(273.15)
    .rename('LST');

  return lst.addBands(ndvi)
            .addBands(ndbi)
            .copyProperties(image, ['system:time_start']);
}


// =============================================================
// 6. LANDSAT IMAGE COLLECTIONS
// =============================================================

// Landsat 5

var l5 = ee.ImageCollection('LANDSAT/LT05/C02/T1_L2')
  .filter(ee.Filter.eq('PROCESSING_LEVEL', 'L2SP'));


// Landsat 7

var l7 = ee.ImageCollection('LANDSAT/LE07/C02/T1_L2')
  .filter(ee.Filter.eq('PROCESSING_LEVEL', 'L2SP'));


// Landsat 8

var l8 = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
  .filter(ee.Filter.eq('PROCESSING_LEVEL', 'L2SP'));


// Landsat 9

var l9 = ee.ImageCollection('LANDSAT/LC09/C02/T1_L2')
  .filter(ee.Filter.eq('PROCESSING_LEVEL', 'L2SP'));


// =============================================================
// 7. CREATE ANNUAL COMPOSITE
// =============================================================

function createComposite(cityGeometry, year) {

  var startDate = ee.Date.fromYMD(year, 1, 1);

  var endDate;

  if (year === currentYear) {
    endDate = ee.Date(Date.now());
  } else {
    endDate = startDate.advance(1, 'year');
  }

  var collection;

  // 2005 and 2010: Landsat 5 + Landsat 7

  if (year <= 2010) {

    collection = l5.merge(l7)
      .filterBounds(cityGeometry)
      .filterDate(startDate, endDate)
      .map(processL57);

  }

  // 2015 onward: Landsat 8 + Landsat 9

  else {

    collection = l8.merge(l9)
      .filterBounds(cityGeometry)
      .filterDate(startDate, endDate)
      .map(processL89);

  }

  print(
    'Scenes for year ' + year,
    collection.size()
  );

  // Annual median composite

  var composite = collection.median()
    .select(['LST', 'NDVI', 'NDBI'])
    .clip(cityGeometry);

  return composite;
}


// =============================================================
// 8. VISUALIZATION SETTINGS
// =============================================================

// LST: Celsius

var lstVis = {
  min: 15,
  max: 50,
  palette: [
    '313695',
    '4575b4',
    '74add1',
    'abd9e9',
    'ffffbf',
    'fdae61',
    'f46d43',
    'd73027',
    'a50026'
  ]
};


// NDVI

var ndviVis = {
  min: -0.2,
  max: 0.8,
  palette: [
    '8c510a',
    'd8b365',
    'f6e8c3',
    'c7eae5',
    '5ab4ac',
    '01665e'
  ]
};


// NDBI

var ndbiVis = {
  min: -0.5,
  max: 0.5,
  palette: [
    '2166ac',
    '67a9cf',
    'd1e5f0',
    'f7f7f7',
    'f4a582',
    'd6604d',
    'b2182b'
  ]
};


// =============================================================
// 9. EXPORT FUNCTION
// =============================================================

function exportIndex(image, cityName, year, indexName,
                     visualization) {

  var indexImage = image.select(indexName);

  var prefix = cityName + '_' + year + '_' + indexName;

  // ORIGINAL FLOAT GEOTIFF

  Export.image.toDrive({
    image: indexImage,
    description: prefix + '_Original',
    folder: exportFolder,
    fileNamePrefix: prefix + '_Original',
    region: image.geometry(),
    scale: exportScale,
    maxPixels: 1e13,
    fileFormat: 'GeoTIFF'
  });

  // COLOUR GEOTIFF

  var colourImage = indexImage.visualize(visualization);

  Export.image.toDrive({
    image: colourImage,
    description: prefix + '_Colour',
    folder: exportFolder,
    fileNamePrefix: prefix + '_Colour',
    region: image.geometry(),
    scale: exportScale,
    maxPixels: 1e13,
    fileFormat: 'GeoTIFF'
  });
}


// =============================================================
// 10. RUN ANALYSIS FOR THREE CITIES AND SIX YEARS
// =============================================================

cities.forEach(function(city) {

  print('====================================');
  print('CITY:', city.name);
  print('====================================');

  years.forEach(function(year) {

    print('Processing:', city.name, year);

    var composite = createComposite(
      city.geometry,
      year
    );

    // Print image information

    print(
      city.name + ' ' + year + ' Composite',
      composite
    );

    // Add map layers

    // To avoid displaying too many layers,
    // display only the latest analysis year.

    if (year === 2026) {

      Map.addLayer(
        composite.select('LST'),
        lstVis,
        city.name + '_2026_LST'
      );

      Map.addLayer(
        composite.select('NDVI'),
        ndviVis,
        city.name + '_2026_NDVI'
      );

      Map.addLayer(
        composite.select('NDBI'),
        ndbiVis,
        city.name + '_2026_NDBI'
      );

    }

    // Export all years and all indices

    if (EXPORT_ALL) {

      exportIndex(
        composite,
        city.name,
        year,
        'LST',
        lstVis
      );

      exportIndex(
        composite,
        city.name,
        year,
        'NDVI',
        ndviVis
      );

      exportIndex(
        composite,
        city.name,
        year,
        'NDBI',
        ndbiVis
      );

    }

  });

});


// =============================================================
// 11. MAP DISPLAY
// =============================================================

// Default map view

Map.setCenter(77.5, 20.0, 5);


// =============================================================
// 12. COMPLETION MESSAGE
// =============================================================

print('====================================');
print('PRJ-20 ANALYSIS SCRIPT COMPLETED');
print('Cities: Bengaluru, Delhi, Pune');
print('Years: 2005, 2010, 2015, 2020, 2025, 2026');
print('Indices: LST, NDVI, NDBI');
print('Export folder:', exportFolder);
print('====================================');
