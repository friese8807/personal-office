function formatToday(date) {
  var days = ['일', '월', '화', '수', '목', '금', '토'];
  return date.getFullYear() + '년 ' + (date.getMonth() + 1) + '월 ' + date.getDate() + '일 (' + days[date.getDay()] + ')';
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatToday: formatToday };
}
if (typeof document !== 'undefined') {
  var todayEl = document.getElementById('today');
  if (todayEl) todayEl.textContent = formatToday(new Date());
}
