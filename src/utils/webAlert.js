import { Alert, Platform } from "react-native";

// React Native's Alert.alert does NOTHING in a browser, so every confirm
// popup in the app (Log out, Delete, errors, "Order placed", ...) would
// silently vanish on the website. This file gives the web the same behavior
// using the browser's own dialogs, once, for the whole app. It is imported
// at the top of AppNavigator.js and does nothing on phones.
//
// Same rules as the phone: a "cancel"-style button is the no-answer, any
// other button is an action that runs its onPress.
function webAlert(title, message, buttons) {
  const text = [title, message].filter(Boolean).join("\n\n");
  const list = Array.isArray(buttons) ? buttons : [];

  // No buttons, or a single OK button: just inform, then run its onPress.
  if (list.length <= 1) {
    window.alert(text);
    if (list[0] && typeof list[0].onPress === "function") list[0].onPress();
    return;
  }

  const cancel = list.find((b) => b.style === "cancel");
  const actions = list.filter((b) => b !== cancel);

  // The usual case: one cancel + one action (Log out, Delete, Exit...).
  if (actions.length === 1) {
    if (window.confirm(text)) {
      if (typeof actions[0].onPress === "function") actions[0].onPress();
    } else if (cancel && typeof cancel.onPress === "function") {
      cancel.onPress();
    }
    return;
  }

  // Several different actions: offer them one at a time, in order.
  for (const action of actions) {
    if (window.confirm(`${text}\n\n${action.text || "OK"}?`)) {
      if (typeof action.onPress === "function") action.onPress();
      return;
    }
  }
  if (cancel && typeof cancel.onPress === "function") cancel.onPress();
}

if (Platform.OS === "web" && typeof window !== "undefined") {
  Alert.alert = webAlert;
}

export default webAlert;