export function userKey(uid, key) {
  return uid ? `${key}:${uid}` : key;
}

export function readUserJson(uid, key, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(userKey(uid, key))) || fallback;
  } catch {
    return fallback;
  }
}

export function writeUserJson(uid, key, value) {
  localStorage.setItem(userKey(uid, key), JSON.stringify(value));
}

export function takeUserJson(uid, key, fallback = null) {
  const storageKey = userKey(uid, key);
  try {
    const value = JSON.parse(localStorage.getItem(storageKey)) || fallback;
    localStorage.removeItem(storageKey);
    return value;
  } catch {
    localStorage.removeItem(storageKey);
    return fallback;
  }
}

export function clearSharedUserCache() {
  ["userProfile", "skillReport", "mockInterviewReport", "careerRoadmapReport"].forEach((key) => {
    localStorage.removeItem(key);
  });
}
