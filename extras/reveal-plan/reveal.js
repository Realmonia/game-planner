// No host access or content scripts. Never open a file, only show its location.
chrome.downloads.onChanged.addListener(async ({ id, state }) => {
  if (state?.current !== 'complete') return
  const [item] = await chrome.downloads.search({ id })
  if (
    item?.exists &&
    item.state === 'complete' &&
    item.url.startsWith('blob:') &&
    item.mime === 'application/vnd.game-planner.reveal+json' &&
    /\.game-planner(?: \(\d+\))?\.json$/i.test(item.filename)
  ) {
    chrome.downloads.show(id)
  }
})
