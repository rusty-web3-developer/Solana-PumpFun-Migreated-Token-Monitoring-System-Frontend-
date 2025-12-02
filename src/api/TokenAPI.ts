import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_BACKEND_URL,
    headers: {
        "ngrok-skip-browser-warning": "true",
    },
});

export const getAllTokens = async () => {
    try {
        const response = await api.get(`/get-all-token-data`);
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const getAllDevModeData = async () => {
    try {
        const response = await api.get(`/get-all-dev-mode-data`);
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const getWalletData = async () => {
    try {
        const response = await api.get(`/get-wallet-data`);
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const saveWalletData = async (walletAddresses: string[], category?: string) => {
    try {
        const response = await api.post(`/save-wallet-data`, {
            walletAddresses: walletAddresses,
            category: category || ''
        });
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const updateWalletCategory = async (walletAddresses: string, category?: string) => {
    try {
        const response = await api.post(`/update-category-wallet`, {
            whitelist: walletAddresses,
            category: category || ''
        });
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
};

export const deleteWalletData = async (walletAddress: string) => {
    try {
        const response = await api.post(`/delete-wallet-data`, {
            whitelist: walletAddress
        });
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export const deleteAllWallets = async () => {
    try {
        const response = await api.get(`/delete-all-data`);
        return response.data;
    } catch (error) {
        console.error(error);
        throw error;
    }
};

export const getfilterWalletInfo = async (walletAddress: string) => {
    try {
        const response = await api.post(`/filter-wallet-data`, {
            walletAddress
        });
        return response.data;
    } catch (error) {
        console.error(error);
        return [];
    }
}