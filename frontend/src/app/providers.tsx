'use client';

import * as React from 'react';
import {
    RainbowKitProvider,
    getDefaultWallets,
    getDefaultConfig,
} from '@rainbow-me/rainbowkit';
import {
    argentWallet,
    trustWallet,
    ledgerWallet,
} from '@rainbow-me/rainbowkit/wallets';
import {
    arbitrum,
    base,
    mainnet,
    optimism,
    polygon,
    sepolia,
    zora,
} from 'wagmi/chains';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';

const helaTestnet = {
    id: 666888,
    name: 'HeLa Testnet',
    nativeCurrency: { name: 'HeLa', symbol: 'HLUSD', decimals: 18 },
    rpcUrls: {
        default: { http: ['https://testnet-rpc.helachain.com'] },
    },
    blockExplorers: {
        default: { name: 'HeLa Explorer', url: 'https://testnet-blockexplorer.helachain.com' }, // Hypothetical URL
    },
    testnet: true,
} as const;

const localhost = {
    id: 31337,
    name: 'Localhost',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: {
        default: { http: ['http://127.0.0.1:8545'] },
    },
    testnet: true,
} as const;

const config = getDefaultConfig({
    appName: 'HelaPe',
    projectId: 'YOUR_PROJECT_ID', // Replace with a valid WC project ID if needed, or leave generic for local
    chains: [localhost, helaTestnet],
    ssr: true, // If your dApp uses server side rendering (SSR)
});

const queryClient = new QueryClient();

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <WagmiProvider config={config}>
            <QueryClientProvider client={queryClient}>
                <RainbowKitProvider>
                    {children}
                </RainbowKitProvider>
            </QueryClientProvider>
        </WagmiProvider>
    );
}
