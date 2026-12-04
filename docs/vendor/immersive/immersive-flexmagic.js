// Immersive FlexMagic browser bridge.
//
// Two jobs:
//   1. Turn a plain control declaration into the schema FlexMagic expects (toSchema).
//   2. Talk to Unity, owning the handshake and the message names: through Vuplex on
//      desktop, and through the studio when the page is in its live preview.
//
// Loads in the browser as window.ImmersiveFlexMagic, and in Node via require().

(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(root);
  else root.ImmersiveFlexMagic = factory(root);
})(typeof self !== 'undefined' ? self : this, function (root) {

  var VALUES_IN = 'discovery.dynamicPropertiesValue';
  var CHANGED_OUT = 'discovery.dynamicPropertiesChanged';
  var ACTION_OUT = 'discovery.dynamicActionTriggered';

  // The web studio has no Vuplex. The page runs in an iframe there, and the studio passes
  // messages between it and Unity unchanged. This gives the page the same window.vuplex to
  // talk through, so a page works on desktop and in the studio.
  function createStudioBridge() {
    if (!root || root.vuplex || typeof root.addEventListener !== 'function' || !root.parent || root.parent === root) return;

    var listeners = [];
    root.addEventListener('message', function (event) {
      var data = event.data;
      if (event.source !== root.parent || !data || data.source !== 'studio') return;
      listeners.forEach(function (listener) { listener({ data: data.message }); });
    });

    root.vuplex = {
      postMessage: function (message) { root.parent.postMessage({ source: 'alchemy', message: message }, '*'); },
      addEventListener: function (type, listener) { if (type === 'message') listeners.push(listener); }
    };
  }

  createStudioBridge();

  // { atom: 'expression' } and the others: the author chooses atoms in Unity, and the page
  // gets their values. valueType is 'string', 'int', 'float' or 'bool'.
  var ATOM_TYPES = { expression: 'variableExpression', picker: 'variablePicker', setter: 'variableSetter' };
  var EMPTY_VALUES = { string: '', int: 0, float: 0, bool: false };

  // "tileCount" -> "Tile Count"
  function humanise(id) {
    return id
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[-_]+/g, ' ')
      .replace(/^./, function (c) { return c.toUpperCase(); });
  }

  function isWhole(n) {
    return typeof n === 'number' && isFinite(n) && Math.floor(n) === n;
  }

  // Work out the FlexMagic type from the declared default.
  // `type` is an escape hatch for anything this cannot infer.
  function typeOf(control) {
    if (control.type) return control.type;
    if (control.atom) return ATOM_TYPES[control.atom];
    if (control.colour) return 'colour';
    if (typeof control.default === 'boolean') return 'bool';
    if (typeof control.default === 'number') {
      var fractionalStep = control.step !== undefined && !isWhole(control.step);
      return fractionalStep || !isWhole(control.default) ? 'float' : 'int';
    }
    return 'text';
  }

  function eachControl(page, fn) {
    var controls = page.controls || {};
    Object.keys(controls).forEach(function (id) { fn(id, controls[id]); });
  }

  // A setter has no value. An atom expression or picker starts empty, until Unity sends
  // the atom's value.
  function defaults(page) {
    var values = {};
    eachControl(page, function (id, control) {
      if (control.atom === 'setter') return;
      values[id] = control.atom && control.default === undefined ? EMPTY_VALUES[control.valueType] : control.default;
    });
    return values;
  }

  // The JSON served at /flexmagic.
  function toSchema(page) {
    var settings = [];

    eachControl(page, function (id, control) {
      var setting = {
        id: id,
        label: control.label || humanise(id),
        type: typeOf(control)
      };

      // An atom setting is filled in by the author in Unity, so it has no default value.
      if (control.atom) {
        if (control.valueType) setting.variableType = control.valueType;
      } else {
        setting.value = control.default;
      }

      if (control.min !== undefined) setting.min = control.min;
      if (control.max !== undefined) setting.max = control.max;
      if (control.step !== undefined) setting.step = control.step;

      if (control.choices) {
        // A dropdown: FlexMagic wants a list of { value, label }.
        setting.options = Object.keys(control.choices).map(function (value) {
          return { value: value, label: control.choices[value] };
        });
      } else if (control.options) {
        // Anything else FlexMagic understands, passed straight through,
        // for example { input: true } or { disableAlpha: true }.
        setting.options = control.options;
      }

      settings.push(setting);
    });

    return {
      schemaId: page.id,
      label: page.title,
      groups: [{ label: page.group || page.title, settings: settings }]
    };
  }

  function send(values) {
    if (!root || !root.vuplex) return false;
    root.vuplex.postMessage(JSON.stringify({ type: CHANGED_OUT, values: values }));
    return true;
  }

  // Runs the atom setter with this id, eg. trigger('onReset').
  function trigger(id) {
    if (!root || !root.vuplex) return false;
    root.vuplex.postMessage(JSON.stringify({ type: ACTION_OUT, action: id }));
    return true;
  }

  // onValues(values) fires whenever Unity pushes a snapshot.
  // onReady() fires once the bridge is live.
  function connect(options) {
    var onValues = (options && options.onValues) || function () {};
    var onReady = (options && options.onReady) || function () {};

    function attach() {
      root.vuplex.addEventListener('message', function (event) {
        var message;
        try {
          message = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        } catch (e) {
          return;
        }
        if (message && message.type === VALUES_IN && message.values) onValues(message.values);
      });
      onReady();
    }

    if (!root) return;
    if (root.vuplex) attach();
    else root.addEventListener('vuplexready', attach);
  }

  return {
    connect: connect,
    send: send,
    trigger: trigger,
    defaults: defaults,
    eachControl: eachControl,
    toSchema: toSchema
  };
});
