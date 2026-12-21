load('src/lib/safe-storage.js');
load('src/lib/location-helper.js');

test('LocationHelper: validates https and localhost URLs and rejects insecure schemes', function () {
  var okHttps = LocationHelper.validateHelperUrl('https://example.github.io/rewrite/gps-helper.html');
  assert.equal(okHttps.ok, true);
  assert.equal(okHttps.origin, 'https://example.github.io');

  var okLocal = LocationHelper.validateHelperUrl('http://127.0.0.1:4174/gps-helper/gps-helper.html');
  assert.equal(okLocal.ok, true);
  assert.equal(okLocal.origin, 'http://127.0.0.1:4174');

  assert.equal(LocationHelper.validateHelperUrl('http://evil.example.com/gps.html').ok, false);
  assert.equal(LocationHelper.validateHelperUrl('javascript:alert(1)').ok, false);
  assert.equal(LocationHelper.validateHelperUrl('').ok, true);
});

test('LocationHelper: builds launch URLs and Google Maps URLs safely', function () {
  var launch = LocationHelper.buildHelperLaunchUrl(
    'https://user.github.io/gps-helper.html',
    'gps_abc_123',
    'https://1817007518-atari-embeds.googleusercontent.com'
  );
  assert.ok(launch.indexOf('nonce=gps_abc_123') !== -1);
  assert.ok(launch.indexOf('openerOrigin=https%3A%2F%2F1817007518-atari-embeds.googleusercontent.com') !== -1);

  assert.equal(
    LocationHelper.buildCoordMapUrl(35.681236, 139.767125),
    'https://maps.google.com/?q=35.681236,139.767125'
  );
  assert.equal(
    LocationHelper.buildMapSearchUrl('東京駅 丸の内中央口'),
    'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('東京駅 丸の内中央口')
  );
});

test('LocationHelper: strictly validates postMessage origin, nonce, and coordinates', function () {
  var origin = 'https://user.github.io';
  var nonce = 'gps_test_999';

  var valid = LocationHelper.parseGpsMessage(
    { type: 'REWRITE_GPS_RESULT', nonce: nonce, ok: true, lat: 35.681236, lng: 139.767125, accuracy: 18.4 },
    origin,
    origin,
    nonce
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.url, 'https://maps.google.com/?q=35.681236,139.767125');
  assert.equal(valid.accuracy, 18);

  // Origin mismatch rejected
  var badOrigin = LocationHelper.parseGpsMessage(
    { type: 'REWRITE_GPS_RESULT', nonce: nonce, ok: true, lat: 35.68, lng: 139.76 },
    'https://attacker.example.com',
    origin,
    nonce
  );
  assert.equal(badOrigin.ok, false);
  assert.equal(badOrigin.reason, 'origin_mismatch');

  // Nonce mismatch rejected
  var badNonce = LocationHelper.parseGpsMessage(
    { type: 'REWRITE_GPS_RESULT', nonce: 'wrong', ok: true, lat: 35.68, lng: 139.76 },
    origin,
    origin,
    nonce
  );
  assert.equal(badNonce.ok, false);
  assert.equal(badNonce.reason, 'nonce_mismatch');

  // Out-of-range coordinates rejected
  var badCoords = LocationHelper.parseGpsMessage(
    { type: 'REWRITE_GPS_RESULT', nonce: nonce, ok: true, lat: 999, lng: 139.76 },
    origin,
    origin,
    nonce
  );
  assert.equal(badCoords.ok, false);
  assert.equal(badCoords.reason, 'invalid_coords');
});
