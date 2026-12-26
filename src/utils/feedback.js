// One host above the navigation stacks, so a success survives navigation.goBack().
let nextId = 0;
let listener;
const pending = [];
export function subscribeFeedback(receive) {
  listener = receive;
  pending.splice(0).forEach(receive);
  return () => {
    if (listener === receive) listener = undefined;
  };
}

function send(kind, title, message, actions) {
  const item = {
    id: ++nextId,
    kind,
    title: String(title || 'AeroGreen'),
    message: message == null ? '' : String(message),
    actions: actions?.length ? actions : [],
  };
  if (listener) listener(item);
  else pending.push(item);
}

export const feedback = {
  success: (...args) => send('success', ...args),
  error: (...args) => send('error', ...args),
  info: (...args) => send('info', ...args),
  warning: (...args) => send('warning', ...args),
  confirm: (...args) => send('confirm', ...args),
};

export function feedbackReducer(state, action) {
  if (action.type === 'close') {
    return state[0]?.id === action.id ? state.slice(1) : state;
  }
  const item = action.item;
  const previous = state[state.length - 1];
  if (
    previous &&
    previous.kind === item.kind &&
    previous.title === item.title &&
    previous.message === item.message &&
    !previous.actions.length &&
    !item.actions.length
  ) {
    return state;
  }
  // Never hold up a question or error behind a transient success.
  const retained = state.filter((x) => !isToast(x));
  return [...retained, item];
}

export function isToast(item) {
  return item?.kind === 'success' && !item.actions.length;
}
