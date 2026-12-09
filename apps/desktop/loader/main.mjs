import { connect } from './connect.mjs';
const c = connect({
  fetch: (...a) => fetch(...a),
  open: (url) => location.replace(url),
  show: (state) => {
    document.getElementById('connecting').hidden = state !== 'connecting';
    document.getElementById('offline').hidden = state !== 'offline';
  },
  onOnline: (fn) => addEventListener('online', fn),
});
document.getElementById('retry').addEventListener('click', () => c.retry());
