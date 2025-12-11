import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { create as createW3Client } from "@web3-storage/w3up-client";
import abi from "./abi/CrowdTask.json";

const CONTRACT_ADDRESS = "0xf3d2a7e94c87b9ae11828df5c55415a796d81da8";

//
// 🔵 Temporary Mock Delegation Key — replace with your actual one later!
//
const TEMP_W3UP_DELEGATION = {
  principal: "did:key:z6MockTemporaryPublicTestKey123",
  proof: { "/": "bagcqMockProof123456789" }
};

//
// Create w3up client (tokenless IPFS uploads)
//
async function getW3Client() {
  const client = await createW3Client();
  await client.addDelegation(TEMP_W3UP_DELEGATION);
  return client;
}

export default function App() {
  const [page, setPage] = useState("create"); // create | solve
  const [provider, setProvider] = useState();
  const [contract, setContract] = useState();
  const [account, setAccount] = useState(null);

  // --- Task Creation ---
  const [photos, setPhotos] = useState([]);
  const [question, setQuestion] = useState("");
  const [maxSolvers, setMaxSolvers] = useState(10);
  const [bountyEth, setBountyEth] = useState("0.02");

  // --- Solve Page ---
  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [myAnswer, setMyAnswer] = useState("");

  // -------------------------------
  // Connect Wallet
  // -------------------------------
  const connectWallet = async () => {
    if (!window.ethereum) return alert("Install MetaMask");

    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    setAccount(accounts[0]);

    const prov = new ethers.BrowserProvider(window.ethereum);
    const signer = await prov.getSigner();

    setProvider(prov);
    setContract(new ethers.Contract(CONTRACT_ADDRESS, abi, signer));
  };

  // --------------------------------
  // Upload images → IPFS
  // --------------------------------
  const uploadImages = async () => {
    const client = await getW3Client();
    const files = [];

    for (const file of photos) {
      files.push(new File([file], file.name));
    }

    const cid = await client.uploadDirectory(files);

    return `ipfs://${cid}`;
  };

  // --------------------------------
  // CREATE TASK
  // --------------------------------
  const createTask = async () => {
    if (!contract) return alert("Connect MetaMask first");

    let ipfsURI = "";
    if (photos.length > 0) {
      ipfsURI = await uploadImages();
    }

    const metadata = {
      question,
      images: ipfsURI,
    };

    const metadataBlob = new Blob([JSON.stringify(metadata)], {
      type: "application/json",
    });

    const metadataFile = new File([metadataBlob], "metadata.json");
    const client = await getW3Client();
    const cid = await client.uploadFile(metadataFile);

    const finalURI = `ipfs://${cid}`;

    const tx = await contract.createTask(
      Number(maxSolvers),
      finalURI,
      { value: ethers.parseEther(bountyEth) }
    );

    await tx.wait();
    alert("Task Created!");
  };

  // --------------------------------
  // LOAD ALL TASKS
  // --------------------------------
  const loadTasks = async () => {
    if (!contract) return;
    const taskCount = Number(await contract.taskCount());

    const loaded = [];
    for (let i = 1; i <= taskCount; i++) {
      const info = await contract.getTaskInfo(i);

      if (info[6] === true) continue; // skip cancelled

      loaded.push({
        id: i,
        uploader: info[0],
        metadataURI: info[1],
        bountyRemaining: ethers.formatEther(info[3]),
        maxSolvers: Number(info[4]),
        solvedCount: Number(info[5])
      });
    }

    setTasks(loaded);
  };

  useEffect(() => {
    if (contract) loadTasks();
  }, [contract]);

  // --------------------------------
  // LOAD SELECTED TASK METADATA
  // --------------------------------
  const openTask = async (task) => {
    const res = await fetch(task.metadataURI.replace("ipfs://", "https://ipfs.io/ipfs/"));
    const meta = await res.json();

    setSelectedTask({
      ...task,
      question: meta.question,
      images: meta.images,
    });
  };

  // --------------------------------
  // SUBMIT ANSWER
  // --------------------------------
  const submitAnswer = async () => {
    const tx = await contract.submitSolution(selectedTask.id, myAnswer);
    await tx.wait();

    alert("Answer submitted!");
    setMyAnswer("");
  };

  // -------------------------------
  // UI
  // -------------------------------
  return (
    <div style={{ padding: "20px", maxWidth: "900px", margin: "auto" }}>
      
      <button onClick={connectWallet}>
        {account ? `Connected: ${account.slice(0, 8)}…` : "Connect MetaMask"}
      </button>

      <hr />

      {/* SWITCH PAGES */}
      <button onClick={() => setPage("create")}>Create Task</button>
      <button onClick={() => setPage("solve")}>Solve Tasks</button>

      <hr />

      {page === "create" && (
        <div>
          <h2>Create Task</h2>

          <input 
            type="file" 
            multiple 
            onChange={(e) => setPhotos([...e.target.files])}
          />

          <textarea
            placeholder="Ask your question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />

          <input 
            type="number" 
            placeholder="Max Solvers" 
            value={maxSolvers}
            onChange={(e) => setMaxSolvers(e.target.value)}
          />

          <input 
            type="text"
            placeholder="Bounty (ETH)"
            value={bountyEth}
            onChange={(e) => setBountyEth(e.target.value)}
          />

          <button onClick={createTask}>Upload & Create Task</button>
        </div>
      )}

      {page === "solve" && (
        <div>
          <h2>Active Tasks</h2>

          {tasks.map((task) => (
            <div key={task.id}>
              <p><b>Task #{task.id}</b></p>
              <p>Bounty Left: {task.bountyRemaining} ETH</p>
              <button onClick={() => openTask(task)}>Open</button>
            </div>
          ))}

          {selectedTask && (
            <div>
              <hr />
              <h3>Task #{selectedTask.id}</h3>
              <p><b>Q:</b> {selectedTask.question}</p>

              {selectedTask.images && (
                <>
                  <p><b>Images:</b></p>
                  <img 
                    src={selectedTask.images.replace("ipfs://", "https://ipfs.io/ipfs/")} 
                    style={{ width: "200px" }}
                  />
                </>
              )}

              <textarea
                placeholder="Your Answer"
                value={myAnswer}
                onChange={(e) => setMyAnswer(e.target.value)}
              />

              <button onClick={submitAnswer}>Submit Answer</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
