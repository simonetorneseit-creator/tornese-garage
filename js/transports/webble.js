// Adattatori Bluetooth Low Energy (BLE) tramite Web Bluetooth (Chrome su PC e Android).
// NON ANCORA PROVATO CON UN ADATTATORE REALE: gli UUID sono quelli piu comuni degli ELM327 BLE.
const SERVICES = [
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '0000ffe5-0000-1000-8000-00805f9b34fb',
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

export class WebBleTransport {
  constructor() {
    this.onData = () => {};
  }
  async open() {
    if (!navigator.bluetooth) throw new Error('Web Bluetooth non disponibile: usa Chrome (PC o Android)');
    this.device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
    const server = await this.device.gatt.connect();
    let notify = null;
    let write = null;
    for (const s of await server.getPrimaryServices()) {
      if (!SERVICES.includes(s.uuid)) continue;
      for (const c of await s.getCharacteristics()) {
        if (!notify && c.properties.notify) notify = c;
        if (!write && (c.properties.write || c.properties.writeWithoutResponse)) write = c;
      }
      if (notify && write) break;
    }
    if (!notify || !write) throw new Error('Servizio seriale BLE non trovato su questo dispositivo');
    this.write_ = write;
    const dec = new TextDecoder();
    notify.addEventListener('characteristicvaluechanged', (e) => this.onData(dec.decode(e.target.value)));
    await notify.startNotifications();
  }
  async write(s) {
    const data = new TextEncoder().encode(s);
    for (let i = 0; i < data.length; i += 20) {
      const chunk = data.slice(i, i + 20);
      if (this.write_.properties.writeWithoutResponse) await this.write_.writeValueWithoutResponse(chunk);
      else await this.write_.writeValue(chunk);
    }
  }
  async close() {
    try { this.device?.gatt?.disconnect(); } catch (_) {}
  }
}
