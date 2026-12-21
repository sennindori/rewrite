var __IS_NODE__ =
  typeof process !== 'undefined' &&
  process.versions &&
  typeof process.versions.node === 'string';
var __RUNNER_CLI_ARGS__ = __IS_NODE__
  ? process.argv.slice(2)
  : typeof arguments !== 'undefined'
    ? Array.prototype.slice.call(arguments)
    : [];

(function (root, files, isNode) {
  'use strict';

  if (isNode) {
    var fs = require('fs');
    var path = require('path');
    var vm = require('vm');
    root.readFile = function (filePath) {
      return fs.readFileSync(path.resolve(process.cwd(), filePath), 'utf8');
    };
    root.load = function (filePath) {
      var abs = path.resolve(process.cwd(), filePath);
      var code = fs.readFileSync(abs, 'utf8');
      vm.runInThisContext(code, { filename: abs });
    };
    root.print = function (msg) {
      process.stdout.write(String(msg) + '\n');
    };
    root.quit = function (code) {
      process.exit(code || 0);
    };
  }

  var tests = [];

  root.test = function (name, fn) {
    tests.push({ name: name, fn: fn });
  };

  root.assert = {
    equal: function (actual, expected, msg) {
      if (actual !== expected) {
        throw new Error(
          (msg ? msg + ' | ' : '') +
            'Expected: ' +
            JSON.stringify(expected) +
            ', Actual: ' +
            JSON.stringify(actual)
        );
      }
    },
    deepEqual: function (actual, expected, msg) {
      var a = JSON.stringify(actual);
      var b = JSON.stringify(expected);
      if (a !== b) {
        throw new Error((msg ? msg + ' | ' : '') + 'Expected: ' + b + ', Actual: ' + a);
      }
    },
    ok: function (value, msg) {
      if (!value) {
        throw new Error(msg || 'Expected truthy value');
      }
    }
  };

  if (files.length === 0) {
    print(JSON.stringify({ passed: 0, failed: 1, failures: [{ name: 'runner', error: 'No test files provided' }] }));
    quit(1);
  }

  for (var i = 0; i < files.length; i++) {
    load(files[i]);
  }

  var passed = 0;
  var failures = [];

  for (var j = 0; j < tests.length; j++) {
    var t = tests[j];
    try {
      t.fn();
      passed += 1;
    } catch (err) {
      failures.push({
        name: t.name,
        error: err && err.message ? err.message : String(err)
      });
    }
  }

  print(
    JSON.stringify({
      total: tests.length,
      passed: passed,
      failed: failures.length,
      failures: failures
    })
  );

  if (failures.length > 0) {
    quit(1);
  }
})(globalThis, __RUNNER_CLI_ARGS__, __IS_NODE__);
