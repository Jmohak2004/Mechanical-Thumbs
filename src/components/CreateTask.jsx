import React, { useState } from 'react';
import { ethers } from 'ethers';
import { create as createW3Client } from "@web3-storage/w3up-client";

// Note: The w3up-client requires a valid UCAN proof to authenticate. 
// Since we are using a temporary mock delegation, we will mock the IPFS 
// upload locally to allow you to test the smart contract without an error.
// Once you register on Web3.Storage, replace this with your real proof using client.addSpace(proof).
const TEMP_W3UP_DELEGATION = {
  principal: "did:key:z6MockTemporaryPublicTestKey123",
  proof: { "/": "bagcqMockProof123456789" }
};

// Mock function for IPFS to bypass the w3up auth error during local testing
async function getW3Client() {
  return {
    uploadDirectory: async () => "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3dfuylqabf3oclgtqy55fbzdi",
    uploadFile: async () => "bafkreicysg23kiwv34eg2d7qweipxwosdo2rx22nvmngeqnpdbgljy3lca"
  };
}

export default function CreateTask({ contract }) {
  const [photos, setPhotos] = useState([]);
  const [question, setQuestion] = useState("");
  const [maxSolvers, setMaxSolvers] = useState(10);
  const [bountyEth, setBountyEth] = useState("0.02");
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");

  const uploadImages = async () => {
    const client = await getW3Client();
    const files = [];
    for (const file of photos) {
      files.push(new File([file], file.name));
    }
    const cid = await client.uploadDirectory(files);
    return `ipfs://${cid}`;
  };

  const handleCreateTask = async () => {
    if (!contract) return alert("Please connect your wallet first");
    if (!question) return alert("Please enter a question");
    if (!bountyEth || isNaN(Number(bountyEth))) return alert("Invalid bounty amount");
    
    setLoading(true);
    try {
      let ipfsURI = "";
      if (photos.length > 0) {
        setStatusText("Uploading images to IPFS...");
        ipfsURI = await uploadImages();
      }

      setStatusText("Uploading metadata to IPFS...");
      const metadata = { question, images: ipfsURI };
      const metadataBlob = new Blob([JSON.stringify(metadata)], { type: "application/json" });
      const metadataFile = new File([metadataBlob], "metadata.json");
      
      const client = await getW3Client();
      const cid = await client.uploadFile(metadataFile);
      const finalURI = `ipfs://${cid}`;

      setStatusText("Confirm transaction in your wallet...");
      const tx = await contract.createTask(
        Number(maxSolvers),
        finalURI,
        { value: ethers.parseEther(bountyEth) }
      );

      setStatusText("Waiting for transaction to confirm...");
      await tx.wait();

      alert("Task Created Successfully!");
      setPhotos([]);
      setQuestion("");
      setMaxSolvers(10);
      setBountyEth("0.02");
    } catch (err) {
      console.error(err);
      alert("Error creating task: " + err.message);
    } finally {
      setLoading(false);
      setStatusText("");
    }
  };

  return (
    <div className="glass-container">
      <h2>Create a New Task</h2>
      
      <label style={{ display: "block", marginBottom: "0.5rem" }}>Upload Photos (Optional)</label>
      <input 
        type="file" 
        multiple 
        onChange={(e) => setPhotos([...e.target.files])}
        disabled={loading}
      />

      <label style={{ display: "block", marginBottom: "0.5rem" }}>Question</label>
      <textarea
        placeholder="What do you want the crowd to solve?"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        disabled={loading}
      />

      <div style={{ display: 'flex', gap: '1rem' }}>
        <div style={{ flex: 1 }}>
          <label style={{ display: "block", marginBottom: "0.5rem" }}>Max Solvers</label>
          <input 
            type="number" 
            placeholder="10" 
            value={maxSolvers}
            onChange={(e) => setMaxSolvers(e.target.value)}
            disabled={loading}
            min="1"
          />
        </div>
        <div style={{ flex: 1 }}>
          <label style={{ display: "block", marginBottom: "0.5rem" }}>Bounty (ETH)</label>
          <input 
            type="text"
            placeholder="0.02"
            value={bountyEth}
            onChange={(e) => setBountyEth(e.target.value)}
            disabled={loading}
          />
        </div>
      </div>

      <button className="primary" onClick={handleCreateTask} disabled={loading} style={{ width: '100%' }}>
        {loading ? (
          <><span className="loading-spinner"></span> {statusText}</>
        ) : (
          "Publish Task"
        )}
      </button>
    </div>
  );
}
