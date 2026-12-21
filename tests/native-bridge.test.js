load('src/lib/location-helper.js');
load('src/lib/native-bridge.js');

test('NativeBridge: safely reports web mode when Capacitor is absent', function () {
  assert.equal(NativeBridge.isNative(null), false);
  assert.equal(NativeBridge.getPlatform(null), 'web');
  assert.equal(NativeBridge.hapticImpact('LIGHT', null), false);
  assert.equal(NativeBridge.setupAppLifecycle({}, null), false);
});

test('NativeBridge: detects native iOS/Android Capacitor runtime, haptics, and backButton lifecycle', function () {
  var impactCalls = [];
  var backHandler = null;
  var exited = false;
  var statusStyles = [];

  var mockCap = {
    isNativePlatform: function () { return true; },
    getPlatform: function () { return 'android'; },
    Plugins: {
      Haptics: {
        impact: function (opts) { impactCalls.push(opts.style); }
      },
      StatusBar: {
        setStyle: function (opts) { statusStyles.push(opts.style); },
        setBackgroundColor: function (opts) { statusStyles.push(opts.color); }
      },
      App: {
        addListener: function (ev, fn) { if (ev === 'backButton') backHandler = fn; },
        exitApp: function () { exited = true; }
      }
    }
  };

  assert.equal(NativeBridge.isNative(mockCap), true);
  assert.equal(NativeBridge.getPlatform(mockCap), 'android');
  assert.equal(NativeBridge.hapticImpact('MEDIUM', mockCap), true);
  assert.deepEqual(impactCalls, ['MEDIUM']);

  var backCount = 0;
  var ok = NativeBridge.setupAppLifecycle({
    onBackButton: function () {
      backCount += 1;
      return backCount === 1;
    }
  }, mockCap);
  assert.equal(ok, true);
  assert.deepEqual(statusStyles, ['DARK', '#050812']);
  assert.ok(typeof backHandler === 'function');

  // First back press handled in-app -> must NOT exit
  backHandler({ canGoBack: true });
  assert.equal(exited, false);
  // Second back press unhandled (at top) -> calls exitApp
  backHandler({ canGoBack: false });
  assert.equal(exited, true);
});

test('NativeBridge: writes, reads, and deletes app data files via Capacitor Filesystem DATA directory', function () {
  var files = Object.create(null);
  var mockCap = {
    isNativePlatform: function () { return true; },
    getPlatform: function () { return 'ios'; },
    Plugins: {
      Filesystem: {
        writeFile: function (opts) {
          assert.equal(opts.directory, 'DATA');
          assert.equal(opts.encoding, 'utf8');
          files[opts.path] = opts.data;
          return { uri: 'file:///Documents/' + opts.path };
        },
        readFile: function (opts) {
          assert.equal(opts.directory, 'DATA');
          return { data: files[opts.path] };
        },
        deleteFile: function (opts) {
          assert.equal(opts.directory, 'DATA');
          delete files[opts.path];
          return {};
        }
      }
    }
  };
  NativeBridge.writeAppDataFile('rewrite-durable-state.json', '{"v":1}', mockCap);
  assert.equal(files['rewrite-durable-state.json'], '{"v":1}');
  NativeBridge.deleteAppDataFile('rewrite-durable-state.json', mockCap);
  assert.equal(files['rewrite-durable-state.json'], undefined);
});
