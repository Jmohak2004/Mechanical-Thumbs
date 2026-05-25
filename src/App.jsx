import React, { useState } from "react";
import { ethers } from "ethers";
import abi from "./abi/CrowdTask.json";

// Components
import Header from "./components/Header";
import CreateTask from "./components/CreateTask";
import SolveTask from "./components/SolveTask";

const CONTRACT_ADDRESS = "0xf3d2a7e94c87b9ae11828df5c55415a796d81da8";

export default function App() {
  const [page, setPage] = useState("create"); // "create" | "solve"
  const [provider, setProvider] = useState();
  const [contract, setContract] = useState();
  const [account, setAccount] = useState(null);

  const connectWallet = async () => {
    if (!window.ethereum) return alert("Please install MetaMask to use this app!");

    try {
      // Request account access
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });
      
      // Enforce Sepolia Network (Chain ID 11155111 / 0xaa36a7)
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }],
        });
      } catch (switchError) {
        // This error code indicates that the chain has not been added to MetaMask.
        if (switchError.code === 4902) {
          alert("Please add the Sepolia network to your MetaMask.");
        } else {
          console.error("Failed to switch to Sepolia:", switchError);
        }
      }

      setAccount(accounts[0]);

      const prov = new ethers.BrowserProvider(window.ethereum);
      const signer = await prov.getSigner();

      setProvider(prov);
      setContract(new ethers.Contract(CONTRACT_ADDRESS, abi, signer));
    } catch (err) {
      console.error(err);
      alert("Failed to connect wallet.");
    }
  };

  return (
    <div className="app-layout">
      <Header account={account} connectWallet={connectWallet} />

      <div className="tabs">
        <button 
          className={page === "create" ? "active" : ""} 
          onClick={() => setPage("create")}
        >
          Create Task
        </button>
        <button 
          className={page === "solve" ? "active" : ""} 
          onClick={() => setPage("solve")}
        >
          Solve Tasks
        </button>
      </div>

      <div className="content">
        {page === "create" && <CreateTask contract={contract} />}
        {page === "solve" && <SolveTask contract={contract} />}
      </div>
    </div>
  );
}
