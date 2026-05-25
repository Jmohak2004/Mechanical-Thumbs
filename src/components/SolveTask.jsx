import React, { useState, useEffect } from 'react';
import { ethers } from 'ethers';

export default function SolveTask({ contract }) {
  const [tasks, setTasks] = useState([]);
  const [selectedTask, setSelectedTask] = useState(null);
  const [myAnswer, setMyAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadTasks = async () => {
    if (!contract) return;
    setLoading(true);
    try {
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
      setTasks(loaded.reverse()); // Show newest first
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, [contract]);

  const openTask = async (task) => {
    setActionLoading(true);
    try {
      // Add better IPFS gateway resolution
      const url = task.metadataURI.replace("ipfs://", "https://ipfs.io/ipfs/");
      const res = await fetch(url);
      const meta = await res.json();

      setSelectedTask({
        ...task,
        question: meta.question,
        images: meta.images,
      });
    } catch (err) {
      alert("Failed to load task metadata");
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  const submitAnswer = async () => {
    if (!myAnswer) return alert("Please provide an answer");
    setActionLoading(true);
    try {
      const tx = await contract.submitSolution(selectedTask.id, myAnswer);
      await tx.wait();
      alert("Answer submitted successfully!");
      setMyAnswer("");
      setSelectedTask(null);
      loadTasks(); // Refresh tasks to update remaining bounty/count
    } catch (err) {
      console.error(err);
      alert("Error submitting answer: " + err.message);
    } finally {
      setActionLoading(false);
    }
  };

  if (!contract) {
    return <div className="glass-container" style={{ textAlign: "center" }}>Please connect your wallet to view tasks.</div>;
  }

  return (
    <div>
      {!selectedTask ? (
        <div className="glass-container">
          <h2>Active Tasks</h2>
          {loading ? (
            <div><span className="loading-spinner"></span> Loading tasks...</div>
          ) : tasks.length === 0 ? (
            <p style={{ color: "var(--text-secondary)" }}>No active tasks found.</p>
          ) : (
            <div className="tasks-grid">
              {tasks.map((task) => (
                <div className="task-card" key={task.id}>
                  <div>
                    <h3>Task #{task.id}</h3>
                    <p>Remaining Bounty: <b>{task.bountyRemaining} ETH</b></p>
                    <p>Solvers: {task.solvedCount} / {task.maxSolvers}</p>
                  </div>
                  <button onClick={() => openTask(task)} disabled={actionLoading}>
                    {actionLoading ? "Opening..." : "View Task"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="glass-container task-detail">
          <button onClick={() => setSelectedTask(null)} style={{ marginBottom: "1rem" }}>
            ← Back to Tasks
          </button>
          
          <h2>Task #{selectedTask.id}</h2>
          
          <div style={{ background: "rgba(0,0,0,0.3)", padding: "1rem", borderRadius: "8px", marginBottom: "1.5rem" }}>
            <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--accent-secondary)" }}>Question:</h3>
            <p style={{ fontSize: "1.2rem", margin: "0.5rem 0 0 0" }}>{selectedTask.question}</p>
          </div>

          {selectedTask.images && (
            <div style={{ marginBottom: "1.5rem" }}>
              <h3 style={{ fontSize: "1.1rem" }}>Reference Images:</h3>
              <img 
                src={selectedTask.images.replace("ipfs://", "https://ipfs.io/ipfs/")} 
                alt="Task Reference"
                className="task-detail-img"
                onError={(e) => { e.target.onerror = null; e.target.src = "https://via.placeholder.com/400x300?text=Image+Load+Error"; }}
              />
            </div>
          )}

          <h3 style={{ fontSize: "1.1rem" }}>Your Answer</h3>
          <textarea
            placeholder="Type your solution here..."
            value={myAnswer}
            onChange={(e) => setMyAnswer(e.target.value)}
            disabled={actionLoading}
          />

          <button className="primary" onClick={submitAnswer} disabled={actionLoading} style={{ width: "100%" }}>
            {actionLoading ? (
              <><span className="loading-spinner"></span> Submitting...</>
            ) : (
              "Submit Answer for Bounty"
            )}
          </button>
        </div>
      )}
    </div>
  );
}
