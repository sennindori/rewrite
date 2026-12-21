load('src/lib/safe-storage.js');
load('src/lib/drum-sound.js');

test('DrumSound: persists ON/OFF preference via SafeStorage with default ON', function () {
  var mem = SafeStorage.createRaw();
  assert.equal(DrumSound.loadEnabled(mem), true);
  DrumSound.saveEnabled(mem, false);
  assert.equal(DrumSound.loadEnabled(mem), false);
  DrumSound.saveEnabled(mem, true);
  assert.equal(DrumSound.loadEnabled(mem), true);
});

test('DrumSound: rate-limits rapid ticks and distinguishes normal vs detent acoustics', function () {
  assert.equal(DrumSound.shouldPlayTick(false, 0, 1000, 34), false);
  assert.equal(DrumSound.shouldPlayTick(true, 0, 1000, 34), true);
  assert.equal(DrumSound.shouldPlayTick(true, 1000, 1020, 34), false);
  assert.equal(DrumSound.shouldPlayTick(true, 1000, 1034, 34), true);

  var normal = DrumSound.getTickParams(false);
  var detent = DrumSound.getTickParams(true);
  assert.ok(detent.filterFreq > normal.filterFreq);
  assert.ok(detent.clickGain > normal.clickGain);
  assert.ok(detent.bodyStartHz > normal.bodyStartHz);

  var ctrl = DrumSound.createController({ enabled: true, minIntervalMs: 34 });
  assert.equal(ctrl.playTick(false, 1000), true);
  assert.equal(ctrl.playTick(true, 1015), false);
  assert.equal(ctrl.playTick(true, 1040), true);
  assert.equal(ctrl.getStats().playCount, 2);

  ctrl.setEnabled(false);
  assert.equal(ctrl.isEnabled(), false);
  assert.equal(ctrl.playTick(true, 2000), false);
  assert.equal(ctrl.getStats().playCount, 2);
});

test('DrumSound: unlocks AudioContext and synthesizes noise+oscillator nodes cleanly', function () {
  var oscStarted = 0;
  var bufStarted = 0;
  var resumedCalls = 0;

  function FakeAudioContext() {
    this.state = 'suspended';
    this.currentTime = 1.25;
    this.sampleRate = 44100;
    this.destination = {};
  }
  FakeAudioContext.prototype.resume = function () {
    resumedCalls += 1;
    this.state = 'running';
    return {
      then: function (cb) { cb(); return { catch: function () {} }; },
      catch: function () {}
    };
  };
  FakeAudioContext.prototype.createBuffer = function (_ch, len) {
    var arr = new Float32Array(len);
    return { getChannelData: function () { return arr; } };
  };
  FakeAudioContext.prototype.createBufferSource = function () {
    return {
      buffer: null,
      connect: function () {},
      start: function () { bufStarted += 1; },
      stop: function () {}
    };
  };
  FakeAudioContext.prototype.createBiquadFilter = function () {
    return {
      type: '',
      frequency: { setValueAtTime: function () {} },
      Q: { setValueAtTime: function () {} },
      connect: function () {}
    };
  };
  FakeAudioContext.prototype.createGain = function () {
    return {
      gain: { setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} },
      connect: function () {}
    };
  };
  FakeAudioContext.prototype.createOscillator = function () {
    return {
      type: '',
      frequency: { setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} },
      connect: function () {},
      start: function () { oscStarted += 1; },
      stop: function () {}
    };
  };

  var ctrl = DrumSound.createController({ enabled: true, AudioContextCtor: FakeAudioContext });
  // First unlock transitions suspended -> running and warms up 1-sample buffer
  var ctx = ctrl.unlock();
  assert.equal(ctx.state, 'running');
  assert.equal(resumedCalls, 1);
  assert.equal(bufStarted, 1);

  // Playing a tick synthesizes both bandpass noise click + triangle body oscillator
  assert.equal(ctrl.playTick(true, 3000), true);
  assert.equal(oscStarted, 1);
  assert.equal(bufStarted, 2);
  assert.equal(ctrl.getStats().audioState, 'running');
});
