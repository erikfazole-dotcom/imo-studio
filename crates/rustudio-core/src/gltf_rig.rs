use super::*;
use serde_json::Value;

pub(super) struct Rig {
    pub bones: Vec<fbx::MeshSkinBone>,
    pub names: Vec<String>,
    world: Vec<Mat4>,
    slots: Vec<Option<usize>>,
    owners: Vec<Option<usize>>,
}

fn indices(value: &Value) -> impl Iterator<Item = usize> + '_ {
    value.as_array().into_iter().flatten().filter_map(|v| v.as_u64().map(|n| n as usize))
}

impl Rig {
    pub fn new(json: &Value, nodes: &[Value]) -> Result<Self, String> {
        let mut parents = vec![None; nodes.len()];
        let mut used = std::collections::HashSet::new();
        let mut names = Vec::new();
        for (i, node) in nodes.iter().enumerate() {
            for child in indices(&node["children"]) {
                let p = parents.get_mut(child).ok_or("Invalid glTF child")?;
                if p.replace(i).is_some() { return Err("Duplicate glTF parent".into()); }
            }
            let mut name = node["name"].as_str().filter(|s| !s.is_empty())
                .map(str::to_owned).unwrap_or_else(|| format!("Bone_{i}"));
            while !used.insert(name.clone()) { name.push_str(&format!("_{i}")); }
            names.push(name);
        }
        let mut needed = vec![false; nodes.len()];
        let mut mark = |mut i: usize| {
            while i < nodes.len() && !needed[i] {
                needed[i] = true;
                if let Some(p) = parents[i] { i = p; } else { break; }
            }
        };
        for skin in json["skins"].as_array().into_iter().flatten() {
            for i in indices(&skin["joints"]) { mark(i); }
        }
        for anim in json["animations"].as_array().into_iter().flatten() {
            for c in anim["channels"].as_array().into_iter().flatten() {
                if matches!(c["target"]["path"].as_str(), Some("rotation" | "translation")) {
                    if let Some(n) = c["target"]["node"].as_u64() { mark(n as usize); }
                }
            }
        }
        let mut rig = Self { names, bones: Vec::new(), world: vec![Mat4::IDENTITY; nodes.len()],
            slots: vec![None; nodes.len()], owners: vec![None; nodes.len()] };
        let mut stack: Vec<_> = (0..nodes.len()).filter(|&i| parents[i].is_none()).collect();
        let mut visited = 0;
        while let Some(i) = stack.pop() {
            visited += 1;
            let parent = parents[i];
            let w = parent.map(|p| rig.world[p]).unwrap_or(Mat4::from_scale(Vec3::splat(GLTF_STUDS_PER_METER)))
                * gltf_node_matrix(&nodes[i]);
            rig.world[i] = w;
            if needed[i] {
                if rig.bones.len() >= 4096 { return Err("Rig exceeds 4096 bones".into()); }
                let (_, rotation) = gltf_node_rest_tr(&nodes[i]);
                let rot = parent.and_then(|p| rig.slots[p]).map(|p| rig.bones[p].rot)
                    .unwrap_or(Mat3::IDENTITY) * Mat3::from_quat(rotation);
                rig.slots[i] = Some(rig.bones.len());
                rig.bones.push(fbx::MeshSkinBone { name: rig.names[i].clone(),
                    parent: parent.and_then(|p| rig.slots[p]), pos: w.transform_point3(Vec3::ZERO), rot });
            }
            rig.owners[i] = rig.slots[i].or_else(|| parent.and_then(|p| rig.owners[p]));
            stack.extend(indices(&nodes[i]["children"]));
        }
        if visited != nodes.len() { return Err("Cycle in glTF hierarchy".into()); }
        Ok(rig)
    }

    pub fn attach(&self, dom: &mut WeakDom, host: Ref, centre: Vec3) {
        use crate::math::Xform;
        let mut refs = Vec::new();
        for b in &self.bones {
            let (parent, pos, rot) = b.parent.map(|p| (refs[p], self.bones[p].pos, self.bones[p].rot))
                .unwrap_or((host, centre, Mat3::IDENTITY));
            let local = Xform { pos: rot.transpose() * (b.pos - pos), rot: rot.transpose() * b.rot };
            refs.push(dom.insert(parent, InstanceBuilder::new("Bone").with_name(b.name.clone())
                .with_property("CFrame", Variant::CFrame(local.to_cframe()))));
        }
    }

    // Rest-space transform plus the four strongest influences for each source vertex.
    pub fn bind(&self, json: &Value, node: usize, attrs: &serde_json::Map<String, Value>,
        buffers: &[Vec<u8>], count: usize) -> Result<Vec<(Mat4, [u16;4], [u8;4])>, String> {
        let Some(s) = json["nodes"][node]["skin"].as_u64() else {
            return Ok(match self.owners[node] {
                Some(b) => vec![(self.world[node], [b as u16,0,0,0], [255,0,0,0]); count],
                None => Vec::new(),
            });
        };
        let skin = &json["skins"][s as usize];
        let views = json["bufferViews"].as_array().ok_or("Missing glTF views")?;
        let acc = json["accessors"].as_array().ok_or("Missing glTF accessors")?;
        let joints: Vec<_> = indices(&skin["joints"]).collect();
        let mut palette = Vec::new();
        for (k, &j) in joints.iter().enumerate() {
            let slot = self.slots.get(j).copied().flatten().ok_or("Invalid glTF joint")?;
            let mut bind = Mat4::IDENTITY;
            if let Some(a) = skin["inverseBindMatrices"].as_u64() {
                let (data,n,stride,ty) = gltf_accessor_layout(buffers,views,acc,a as usize,64)
                    .ok_or("Invalid inverse bind matrices")?;
                if ty != 5126 || k >= n { return Err("Invalid inverse bind matrix".into()); }
                let m = std::array::from_fn(|i| {
                    let o = k*stride + i*4;
                    f32::from_le_bytes(data[o..o+4].try_into().unwrap())
                });
                bind = Mat4::from_cols_array(&m);
            }
            palette.push((slot as u16, self.world[j] * bind));
        }
        let mut sets = Vec::new();
        for set in 0..2 {
            let mut pair = Vec::new();
            for key in ["JOINTS", "WEIGHTS"] {
                let Some(a) = attrs.get(&format!("{key}_{set}")).and_then(Value::as_u64) else { continue };
                let a = a as usize;
                let width = match acc.get(a).and_then(|x| x["componentType"].as_u64()) {
                    Some(5121) => 1, Some(5123) => 2, Some(5126) if key == "WEIGHTS" => 4,
                    _ => return Err("Unsupported skin component".into()),
                };
                let (data,n,stride,_) = gltf_accessor_layout(buffers,views,acc,a,4*width).ok_or("Invalid glTF weights")?;
                if n != count || acc[a]["type"] != "VEC4" { return Err("Mismatched glTF weights".into()); }
                pair.push((data,stride,width));
            }
            if set == 1 && pair.is_empty() { break; }
            if pair.len() != 2 { return Err("Missing glTF joints or weights".into()); }
            sets.push(pair);
        }
        let mut result = Vec::with_capacity(count);
        for v in 0..count {
            let mut influences = [(0.0f32,0usize);8];
            for (s,pair) in sets.iter().enumerate() {
                let (ids,js,jw) = pair[0];
                let (ws,ts,tw) = pair[1];
                for k in 0..4 {
                    let j = &ids[v*js+k*jw..];
                    let w = &ws[v*ts+k*tw..];
                    let id = if jw == 1 { j[0] as usize } else { u16::from_le_bytes([j[0],j[1]]) as usize };
                    let weight = match tw {
                        1 => w[0] as f32 / 255.0,
                        2 => u16::from_le_bytes([w[0],w[1]]) as f32 / 65535.0,
                        _ => f32::from_le_bytes(w[..4].try_into().unwrap()),
                    };
                    if weight > 0.0 && weight.is_finite() { influences[s*4+k] = (weight,id); }
                }
            }
            influences.sort_unstable_by(|a,b| b.0.total_cmp(&a.0));
            let sum: f32 = influences[..4].iter().map(|x| x.0).sum();
            if sum <= 0.0 || !sum.is_finite() { return Err("Invalid vertex weights".into()); }
            let mut matrix = Mat4::ZERO;
            let mut ids = [0;4];
            let mut weights = [0;4];
            let mut remaining = 255u8;
            for k in (0..4).rev() {
                let (weight,id) = influences[k];
                if weight == 0.0 { continue; }
                let &(slot,m) = palette.get(id).ok_or("Joint outside skin")?;
                ids[k] = slot;
                weights[k] = if k == 0 { remaining } else { ((weight/sum*255.0).round() as u8).min(remaining) };
                remaining -= weights[k];
                matrix += m * (weight/sum);
            }
            result.push((matrix,ids,weights));
        }
        Ok(result)
    }
}
