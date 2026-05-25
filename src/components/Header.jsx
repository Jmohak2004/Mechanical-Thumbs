import React from 'react';

export default function Header({ account, connectWallet }) {
  return (
    <div className="header">
      <h1 className="header-title">Mechanical Thumbs</h1>
      <button className="primary" onClick={connectWallet}>
        {account ? `Connected: ${account.slice(0, 6)}…${account.slice(-4)}` : "Connect Wallet"}
      </button>
    </div>
  );
}
