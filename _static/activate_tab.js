// Based on https://stackoverflow.com/a/38241481/724176
function getOS() {
  const userAgent = window.navigator.userAgent,
    platform =
      window.navigator?.userAgentData?.platform || window.navigator.platform,
    macosPlatforms = ["macOS", "Macintosh", "MacIntel", "MacPPC", "Mac68K"],
    windowsPlatforms = ["Win32", "Win64", "Windows", "WinCE"],
    iosPlatforms = ["iPhone", "iPad", "iPod"];

  if (macosPlatforms.includes(platform)) {
    return "macOS";
  } else if (iosPlatforms.includes(platform)) {
    return "iOS";
  } else if (windowsPlatforms.includes(platform)) {
    return "Windows";
  } else if (/Android/.test(userAgent)) {
    return "Android";
  } else if (/Linux/.test(platform)) {
    return "Unix";
  }

  return "unknown";
}

function activateTab(tabName) {
  // Find all label elements containing the specified tab name
  const labels = document.querySelectorAll(".tab-label");

  labels.forEach((label) => {
    if (label.textContent.includes(tabName)) {
      // Find the associated input element using the 'for' attribute
      const tabInputId = label.getAttribute("for");
      const tabInput = document.getElementById(tabInputId);

      // Check if the input element exists before attempting to set the "checked" attribute
      if (tabInput) {
        // Activate the tab by setting its "checked" attribute to true
        tabInput.checked = true;
      }
    }
  });

  if (tabName === "macOS" || tabName === "Linux") {
    activateUnixFallback(tabName);
  }
}

function activateUnixFallback(tabName) {
  document.querySelectorAll(".tab-set").forEach((tabSet) => {
    const labels = Array.from(tabSet.querySelectorAll(":scope > .tab-label"));
    if (labels.some((label) => label.textContent.trim() === tabName)) {
      return;
    }

    const unixLabel = labels.find((label) =>
      ["Unix", "Unix/macOS"].includes(label.textContent.trim()),
    );
    if (unixLabel?.control) {
      unixLabel.control.checked = true;
    }
  });
}

document.addEventListener("click", (event) => {
  const label = event.target.closest(".tab-label");
  const tabName = label?.textContent.trim();
  if (tabName === "macOS" || tabName === "Linux") {
    activateUnixFallback(tabName);
  }
});

// Content inside an unselected tab is hidden, so the browser can't scroll to
// it. Select the tabs containing the anchor, then scroll.
function activateTabForHash() {
  const target = document.getElementById(
    decodeURIComponent(location.hash.slice(1)),
  );
  // Walk outwards in case of nested tab sets.
  let content = target?.closest(".tab-content");
  while (content) {
    activateTab(content.previousElementSibling.textContent.trim());
    content = content.parentElement.closest(".tab-content");
  }
  target?.scrollIntoView();
}

document.addEventListener("DOMContentLoaded", activateTabForHash);
window.addEventListener("hashchange", activateTabForHash);
