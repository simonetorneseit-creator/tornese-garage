// Adattatori USB o Bluetooth classico (porta COM virtuale) tramite Web Serial (Chrome / Edge su PC).
// NON ANCORA PROVATO CON UN ADATTATORE REALE.
export class WebSerialTransport {
  constructor(baudRate = 38400) {
    this.baudRate = baudRate;
    this.onData = () => {};
    this.port = null;
  }
  async open() {
    if (!('serial' in navigator)) throw new Error('Web Serial non disponibile: usa Chrome o Edge su PC');
    this.port = await navigator.serial.requestPort();
    await this.port.open({ baudRate: this.baudRate });
    this.writer = this.port.writable.getWriter();
    this.reading = true;
    (async () => {
      const dec = new TextDecoder();
      while (this.reading && this.port.readable) {
        const reader = this.port.readable.getReader();
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            this.onData(dec.decode(value));
          }
        } catch (_) {
          break;
        } finally {
          reader.releaseLock();
        }
      }
    })();
  }
  async write(s) {
    await this.writer.write(new TextEncoder().encode(s));
  }
  async close() {
    this.reading = false;
    try { this.writer?.releaseLock(); } catch (_) {}
    try { await this.port?.close(); } catch (_) {}
  }
}
