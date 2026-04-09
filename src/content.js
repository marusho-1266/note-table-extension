// note表インサーター - コンテンツスクリプト
// popupからメッセージを受け取り、noteエディタに表を挿入する

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "INSERT_TABLE") {
    const text = message.text;
    insertTextIntoNote(text);
    sendResponse({ success: true });
  }
});

function insertTextIntoNote(text) {
  // noteのエディタ（ProseMirror / contenteditable）を探す
  const editor =
    document.querySelector(".ProseMirror") ||
    document.querySelector('[contenteditable="true"]') ||
    document.querySelector(".o-editable");

  if (!editor) {
    alert("noteのエディタが見つかりませんでした。\n記事の編集画面で使用してください。");
    return;
  }

  editor.focus();

  // クリップボード経由で貼り付け（最も安定した方法）
  navigator.clipboard.writeText(text).then(() => {
    document.execCommand("paste");
  }).catch(() => {
    // フォールバック: execCommand insertText
    document.execCommand("insertText", false, text);
  });
}
