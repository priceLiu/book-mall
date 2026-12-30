"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld("publisherDesktop", {
    getAuth: () => electron_1.ipcRenderer.invoke("get-auth"),
    openLogin: () => electron_1.ipcRenderer.invoke("open-login"),
    logout: () => electron_1.ipcRenderer.invoke("logout"),
    openExternal: (url) => electron_1.ipcRenderer.invoke("open-external", url),
    listAccounts: () => electron_1.ipcRenderer.invoke("list-accounts"),
    addAccount: (platformId, label) => electron_1.ipcRenderer.invoke("add-account", { platformId, label }),
    removeAccount: (accountId) => electron_1.ipcRenderer.invoke("remove-account", accountId),
    checkAllAccounts: () => electron_1.ipcRenderer.invoke("check-all-accounts"),
    openAccountLogin: (accountId) => electron_1.ipcRenderer.invoke("open-account-login", accountId),
    publishBatch: (accountIds, content, title, images, videoUrl) => electron_1.ipcRenderer.invoke("publish-batch", { accountIds, content, title, images, videoUrl }),
    getPendingHandoff: () => electron_1.ipcRenderer.invoke("get-pending-handoff"),
    listLibraryAssets: () => electron_1.ipcRenderer.invoke("list-library-assets"),
    onHandoff: (callback) => {
        electron_1.ipcRenderer.on("handoff-received", (_e, handoff) => callback(handoff));
    },
    onAuthUpdated: (callback) => {
        electron_1.ipcRenderer.on("auth-updated", (_e, auth) => callback(auth));
    },
    onAccountsUpdated: (callback) => {
        electron_1.ipcRenderer.on("accounts-updated", (_e, list) => callback(list));
    },
});
