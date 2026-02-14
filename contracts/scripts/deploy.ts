import { ethers } from "hardhat";

async function main() {
    const [deployer] = await ethers.getSigners();

    console.log("Deploying contracts with the account:", deployer.address);

    // Deploy MockHLUSD
    const MockHLUSD = await ethers.getContractFactory("MockHLUSD");
    const mockToken = await MockHLUSD.deploy();
    await mockToken.waitForDeployment();
    const mockTokenAddress = await mockToken.getAddress();

    console.log("MockHLUSD deployed to:", mockTokenAddress);

    // Deploy HelaPe
    const taxVault = deployer.address; // For testing, deployer is tax vault
    const taxRate = 1000; // 10%

    const HelaPe = await ethers.getContractFactory("HelaPe");
    const helaPe = await HelaPe.deploy(mockTokenAddress, taxVault, taxRate);
    await helaPe.waitForDeployment();

    console.log("HelaPe deployed to:", await helaPe.getAddress());
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
