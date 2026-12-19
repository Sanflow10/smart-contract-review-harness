const { expect } = require("chai");
const { ethers } = require("hardhat");

// Local runtime proof of a synthetic example. It demonstrates a mechanism and a
// testing style (controls + exploit path + fixed path), not anything about a
// deployed system.

const AMOUNT = ethers.parseEther("1");
const FUND = ethers.parseEther("10");
const abi = ethers.AbiCoder.defaultAbiCoder();

async function sign(signer, innerHash) {
  // signMessage applies the EIP-191 personal_sign prefix over the 32-byte hash,
  // which is exactly what the vaults re-derive on-chain before ecrecover.
  return signer.signMessage(ethers.getBytes(innerHash));
}

describe("SignatureBindingExample", () => {
  let caller, operator, attacker, recipient, vuln, fixed, chainId, now;

  beforeEach(async () => {
    [caller, operator, attacker, recipient] = await ethers.getSigners();

    const Vuln = await ethers.getContractFactory("VulnerableVault");
    vuln = await Vuln.deploy(operator.address, { value: FUND });
    await vuln.waitForDeployment();

    const Fixed = await ethers.getContractFactory("FixedVault");
    fixed = await Fixed.deploy(operator.address, { value: FUND });
    await fixed.waitForDeployment();

    chainId = (await ethers.provider.getNetwork()).chainId;
    now = (await ethers.provider.getBlock("latest")).timestamp;
  });

  describe("VulnerableVault (binds only amount)", () => {
    it("redirects a signature to an unintended recipient", async () => {
      // operator authorizes a payout of AMOUNT; the digest does not name who
      const inner = ethers.keccak256(abi.encode(["uint256"], [AMOUNT]));
      const sig = await sign(operator, inner);

      // attacker presents it for themselves
      await expect(
        vuln.connect(caller).withdraw(AMOUNT, attacker.address, sig)
      ).to.changeEtherBalance(attacker, AMOUNT);
    });

    it("replays the same signature while funds remain", async () => {
      const inner = ethers.keccak256(abi.encode(["uint256"], [AMOUNT]));
      const sig = await sign(operator, inner);

      await vuln.connect(caller).withdraw(AMOUNT, attacker.address, sig);
      // no nonce, so the same signature pays again
      await expect(
        vuln.connect(caller).withdraw(AMOUNT, attacker.address, sig)
      ).to.changeEtherBalance(attacker, AMOUNT);
    });

    it("control: a non-operator signature does not release", async () => {
      const inner = ethers.keccak256(abi.encode(["uint256"], [AMOUNT]));
      const sig = await sign(attacker, inner); // wrong signer
      await expect(
        vuln.connect(caller).withdraw(AMOUNT, attacker.address, sig)
      ).to.be.revertedWithCustomError(vuln, "BadSignature");
    });
  });

  describe("FixedVault (binds chain, contract, recipient, amount, nonce, deadline)", () => {
    async function signFixed(signer, to, amount, nonce, deadline) {
      const inner = ethers.keccak256(
        abi.encode(
          ["uint256", "address", "address", "uint256", "uint256", "uint256"],
          [chainId, await fixed.getAddress(), to, amount, nonce, deadline]
        )
      );
      return sign(signer, inner);
    }

    it("control: the intended release works exactly once", async () => {
      const deadline = now + 3600;
      const sig = await signFixed(operator, recipient.address, AMOUNT, 1, deadline);

      await expect(
        fixed.connect(caller).withdraw(AMOUNT, recipient.address, 1, deadline, sig)
      ).to.changeEtherBalance(recipient, AMOUNT);

      // same authorization again -> nonce already spent
      await expect(
        fixed.connect(caller).withdraw(AMOUNT, recipient.address, 1, deadline, sig)
      ).to.be.revertedWithCustomError(fixed, "NonceUsed");
    });

    it("rejects a redirect to another recipient", async () => {
      const deadline = now + 3600;
      // signed for `recipient`, presented for `attacker`
      const sig = await signFixed(operator, recipient.address, AMOUNT, 2, deadline);
      await expect(
        fixed.connect(caller).withdraw(AMOUNT, attacker.address, 2, deadline, sig)
      ).to.be.revertedWithCustomError(fixed, "BadSignature");
    });

    it("rejects an expired authorization", async () => {
      const deadline = now - 1;
      const sig = await signFixed(operator, recipient.address, AMOUNT, 3, deadline);
      await expect(
        fixed.connect(caller).withdraw(AMOUNT, recipient.address, 3, deadline, sig)
      ).to.be.revertedWithCustomError(fixed, "Expired");
    });

    it("control: a non-operator signature does not release", async () => {
      const deadline = now + 3600;
      const sig = await signFixed(attacker, recipient.address, AMOUNT, 4, deadline);
      await expect(
        fixed.connect(caller).withdraw(AMOUNT, recipient.address, 4, deadline, sig)
      ).to.be.revertedWithCustomError(fixed, "BadSignature");
    });
  });
});
