// AlgoLens Background Service Worker

chrome.runtime.onInstalled.addListener(() => {
  console.log('AlgoLens installed.');
});

// Handle messages from content script or popup if needed
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'PING') {
    sendResponse({ status: 'ok' });
  }
  return true;
});
