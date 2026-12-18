// Escape user input before using it inside a RegExp (prevents regex injection / ReDoS patterns).
module.exports = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
