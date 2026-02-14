'use client';

import { useState, useEffect } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useReadContract, useWriteContract } from 'wagmi';
import { formatEther } from 'viem';
import { HELAPE_ADDRESS, HELAPE_ABI, MOCK_TOKEN_ADDRESS, MOCK_TOKEN_ABI } from '@/utils/contracts';

export default function EmployeeDashboard() {
    const { address } = useAccount();
    const { writeContractAsync } = useWriteContract();

    const [streamId, setStreamId] = useState(''); // Simple input for MVP to find stream
    const [loading, setLoading] = useState(false);

    // Read Claimable (On Chain)
    const { data: onChainClaimable, refetch: refetchClaimable } = useReadContract({
        address: HELAPE_ADDRESS,
        abi: HELAPE_ABI,
        functionName: 'getClaimableBalance',
        args: streamId ? [BigInt(streamId)] : undefined,
        query: {
            enabled: !!streamId
        }
    });

    // Read Stream Details for Realtime Ticker
    const { data: streamDetails } = useReadContract({
        address: HELAPE_ADDRESS,
        abi: HELAPE_ABI,
        functionName: 'streams',
        args: streamId ? [BigInt(streamId)] : undefined,
        query: {
            enabled: !!streamId
        }
    });

    // Read Wallet Balance
    const { data: walletBalance, refetch: refetchWallet } = useReadContract({
        address: MOCK_TOKEN_ADDRESS,
        abi: MOCK_TOKEN_ABI,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
    });

    // Real-time Ticker Effect
    useEffect(() => {
        if (!streamDetails || !onChainClaimable) return;

        const interval = setInterval(() => {
            refetchClaimable();
        }, 1000);

        return () => clearInterval(interval);
    }, [streamDetails, onChainClaimable, refetchClaimable]);

    const handleWithdraw = async () => {
        if (!streamId) return;
        try {
            setLoading(true);
            await writeContractAsync({
                address: HELAPE_ADDRESS,
                abi: HELAPE_ABI,
                functionName: 'withdrawFromStream',
                args: [BigInt(streamId)],
            });
            alert('Withdrawal Submitted!');
            refetchClaimable();
            refetchWallet();
        } catch (e) {
            console.error(e);
            alert('Error withdrawing');
        } finally {
            setLoading(false);
        }
    };


    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
            <nav className="flex items-center justify-between px-8 py-4 bg-white border-b border-gray-200">
                <h1 className="text-xl font-bold text-green-600">HelaPe Employee</h1>
                <ConnectButton />
            </nav>

            <main className="max-w-4xl mx-auto mt-12 p-6 space-y-8">
                {/* Wallet Balance */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 className="text-gray-500 text-sm font-medium">Your Wallet Balance</h2>
                    <p className="text-2xl font-bold mt-1">
                        {walletBalance ? formatEther(walletBalance as bigint) : '0'} <span className="text-sm text-gray-400">HLUSD</span>
                    </p>
                </div>

                {/* Active Stream Card */}
                <div className="bg-white p-8 rounded-xl shadow-lg border border-green-100 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 opacity-5">
                        <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 20 20"><path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z"></path></svg>
                    </div>

                    <h2 className="text-xl font-bold mb-6 z-10 relative">Your Salary Stream</h2>

                    <div className="mb-6">
                        <label className="block text-sm font-medium text-gray-700 mb-2">Enter Stream ID to Track</label>
                        <input
                            type="number"
                            placeholder="Ex: 0"
                            className="w-full max-w-xs px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-green-500 outline-none"
                            value={streamId}
                            onChange={(e) => setStreamId(e.target.value)}
                        />
                    </div>

                    <div className="grid md:grid-cols-2 gap-8 z-10 relative">
                        <div>
                            <p className="text-gray-500 text-sm uppercase tracking-wider font-semibold">Claimable Earnings</p>
                            <div className="text-4xl font-mono font-bold mt-2 text-green-600">
                                {onChainClaimable ? formatEther(onChainClaimable as bigint) : '0.0000'}
                                <span className="text-lg text-gray-400 font-sans ml-2">HLUSD</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-2 animate-pulse">Streaming live...</p>
                        </div>

                        <div className="flex items-end justify-end">
                            <button
                                onClick={handleWithdraw}
                                disabled={loading || !onChainClaimable || onChainClaimable === BigInt(0)}
                                className="w-full md:w-auto px-8 py-3 bg-green-600 text-white font-bold rounded-lg hover:bg-green-700 shadow-md transform hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:transform-none"
                            >
                                {loading ? 'Withdrawing...' : 'Withdraw to Wallet'}
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
