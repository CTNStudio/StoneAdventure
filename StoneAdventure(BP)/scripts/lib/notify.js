import { displayMessage, messageChannels } from "../messageManager.js";

export function notify(player, key, withArgs) {
    const message = withArgs === undefined ? { translate: key } : { translate: key, with: withArgs };
    displayMessage(player, message, { channel: messageChannels.actionbar });
}
