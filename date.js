function formatToday(date) {
  var days = ['일', '월', '화', '수', '목', '금', '토'];
  return date.getFullYear() + '년 ' + (date.getMonth() + 1) + '월 ' + date.getDate() + '일 (' + days[date.getDay()] + ')';
}

// 로컬(한국) 날짜 기준 'YYYY-MM-DD'. toISOString()은 UTC라 자정~09시에 하루가 어긋나서 쓰지 않는다.
function toDateKey(date) {
  var m = date.getMonth() + 1;
  var d = date.getDate();
  return date.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatToday: formatToday, toDateKey: toDateKey };
}
if (typeof document !== 'undefined') {
  var todayEl = document.getElementById('today');
  if (todayEl) todayEl.textContent = formatToday(new Date());
}
