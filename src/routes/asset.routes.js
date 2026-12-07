const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/auth.middleware");

const {
    createAsset,
    getAssets,
    getAssetById,
    updateAsset,
    deleteAsset
} = require("../controllers/asset.controller");

router.use(protect);

router.post("/", createAsset);
router.get("/", getAssets);
router.get("/:id", getAssetById);
router.put("/:id", updateAsset);
router.delete("/:id", deleteAsset);

module.exports = router;