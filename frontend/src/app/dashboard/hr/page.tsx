'use client';

import { useState, useEffect } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { HELAPE_ADDRESS, MOCK_TOKEN_ADDRESS, HELAPE_ABI, MOCK_TOKEN_ABI } from '@/utils/contracts';

export default function HRDashboard() {
    const { address } = useAccount();
    const { writeContractAsync } = useWriteContract();

    const [recipient, setRecipient] = useState('');
    const [salary, setSalary] = useState('');
    const [startDate, setStartDate] = useState('');
    const [manageStreamId, setManageStreamId] = useState('');
    const [loading, setLoading] = useState(false);

    // Read Balance
    const { data: balance, refetch: refetchBalance } = useReadContract({
        address: MOCK_TOKEN_ADDRESS,
        abi: MOCK_TOKEN_ABI,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
    });

    // Helper: Convert Salary to Rate
    // Seconds in month = 2,592,000 (30 days)
    // Rate = Salary / 2,592,000
    const handleCreateStream = async () => {
        if (!recipient || !salary || !startDate) return;
        try {
            setLoading(true);
            const salaryWei = parseEther(salary);
            const durationSec = 2592000n; // 30 days
            const rateWei = salaryWei / durationSec;

            const startTimestamp = Math.floor(new Date(startDate).getTime() / 1000);
            const totalAmount = rateWei * durationSec; // Should match Salary roughly

            // 1. Approve
            console.log('Approving...');
            const approveTx = await writeContractAsync({
                address: MOCK_TOKEN_ADDRESS,
                abi: MOCK_TOKEN_ABI,
                functionName: 'approve',
                args: [HELAPE_ADDRESS, totalAmount],
            });
            console.log('Approved:', approveTx);

            alert("Please confirm Approval tx. Then confirm Create Stream tx.");

            // 2. Create Stream
            await writeContractAsync({
                address: HELAPE_ADDRESS,
                abi: HELAPE_ABI,
                functionName: 'createStream',
                args: [recipient as `0x${string}`, rateWei, BigInt(startTimestamp)],
            });

            alert('Stream Created!');
            refetchBalance();
        } catch (e) {
            console.error(e);
            alert('Error creating stream');
        } finally {
            setLoading(false);
        }
    };

    const handlePauseStream = async () => {
        if (!manageStreamId) return;
        try {
            await writeContractAsync({
                address: HELAPE_ADDRESS,
                abi: HELAPE_ABI,
                functionName: 'pauseStream',
                args: [BigInt(manageStreamId)],
            });
            alert('Stream Paused');
        } catch (e) {
            console.error(e);
            alert('Error pausing stream');
        }
    };

    const handleResumeStream = async () => {
        if (!manageStreamId) return;
        try {
            await writeContractAsync({
                address: HELAPE_ADDRESS,
                abi: HELAPE_ABI,
                functionName: 'resumeStream',
                args: [BigInt(manageStreamId)],
            });
            alert('Stream Resumed');
        } catch (e) {
            console.error(e);
            alert('Error resuming stream');
        }
    };

    const handleCancelStream = async () => {
        if (!manageStreamId) return;
        try {
            await writeContractAsync({
                address: HELAPE_ADDRESS,
                abi: HELAPE_ABI,
                functionName: 'cancelStream',
                args: [BigInt(manageStreamId)],
            });
            alert('Stream Cancelled');
        } catch (e) {
            console.error(e);
            alert('Error cancelling stream');
        }
    };


    return (
        <div className="min-h-screen bg-gray-50 text-gray-900 font-sans">
            <nav className="flex items-center justify-between px-8 py-4 bg-white border-b border-gray-200">
                <h1 className="text-xl font-bold text-indigo-600">HelaPe HR</h1>
                <ConnectButton />
            </nav>

            <main className="max-w-4xl mx-auto mt-12 p-6 space-y-8">
                {/* Treasury Card */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center">
                    <div>
                        <h2 className="text-gray-500 text-sm font-medium">Your Treasury Balance</h2>
                        <p className="text-3xl font-bold mt-2">
                            {balance ? formatEther(balance as bigint) : '0'} <span className="text-lg text-gray-400">HLUSD</span>
                        </p>
                    </div>
                </div>

                {/* Create Stream Form */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 className="text-lg font-bold mb-6">Start Salary Stream</h2>
                    <div className="grid gap-6 md:grid-cols-2">
                        <div className="col-span-2">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Employee Address</label>
                            <input
                                type="text"
                                placeholder="0x..."
                                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={recipient}
                                onChange={(e) => setRecipient(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Monthly Salary (HLUSD)</label>
                            <input
                                type="number"
                                placeholder="5000"
                                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={salary}
                                onChange={(e) => setSalary(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
                            <input
                                type="datetime-local"
                                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="mt-8 flex justify-end">
                        <button
                            onClick={handleCreateStream}
                            disabled={loading || !address}
                            className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                        >
                            {loading ? 'Processing...' : 'Start Stream'}
                        </button>
                    </div>
                </div>

                {/* Manage Stream Section */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
                    <h2 className="text-lg font-bold mb-6">Manage Existing Stream</h2>
                    <div className="flex gap-4 items-end">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-700 mb-2">Stream ID</label>
                            <input
                                type="number"
                                placeholder="0"
                                className="w-full px-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={manageStreamId}
                                onChange={(e) => setManageStreamId(e.target.value)}
                            />
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={handlePauseStream}
                                className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600"
                            >
                                Pause
                            </button>
                            <button
                                onClick={handleResumeStream}
                                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600"
                            >
                                Resume
                            </button>
                            <button
                                onClick={handleCancelStream}
                                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
