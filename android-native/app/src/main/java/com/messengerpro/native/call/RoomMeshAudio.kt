package com.messengerpro.app.call

import android.content.Context
import android.media.AudioManager
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription

class RoomMeshAudio(private val context: Context) {
    private var factory: PeerConnectionFactory? = null
    private val eglBase: EglBase = EglBase.create()
    private var audioSource: AudioSource? = null
    private var localAudioTrack: AudioTrack? = null
    private val connections = linkedMapOf<String, PeerConnection>()
    private var iceServers: List<PeerConnection.IceServer> = emptyList()

    var onIceCandidate: ((targetUserId: String, candidate: IceCandidate) -> Unit)? = null
    var onConnectionState: ((userId: String, state: String) -> Unit)? = null

    fun initFactory() {
        PeerConnectionFactory.initialize(
            PeerConnectionFactory.InitializationOptions.builder(context).createInitializationOptions()
        )
        factory = PeerConnectionFactory.builder().createPeerConnectionFactory()
    }

    fun setIceServers(servers: List<PeerConnection.IceServer>) {
        iceServers = servers
    }

    fun startLocalAudio() {
        val f = factory ?: return
        val constraints = MediaConstraints()
        audioSource = f.createAudioSource(constraints)
        localAudioTrack = f.createAudioTrack("roomAudio0", audioSource)
        localAudioTrack?.setEnabled(true)
    }

    fun setMicEnabled(enabled: Boolean) {
        localAudioTrack?.setEnabled(enabled)
    }

    fun ensurePeer(userId: String, createOffer: Boolean, onSdp: (SessionDescription) -> Unit) {
        if (connections.containsKey(userId)) return
        val f = factory ?: return
        val config = PeerConnection.RTCConfiguration(iceServers)
        config.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
        val pc = f.createPeerConnection(config, object : PeerConnection.Observer {
            override fun onSignalingChange(state: PeerConnection.SignalingState?) {}
            override fun onIceConnectionChange(state: PeerConnection.IceConnectionState?) {
                onConnectionState?.invoke(userId, state?.name ?: "")
            }
            override fun onIceConnectionReceivingChange(receiving: Boolean) {}
            override fun onIceGatheringChange(state: PeerConnection.IceGatheringState?) {}
            override fun onIceCandidate(candidate: IceCandidate?) {
                if (candidate != null) onIceCandidate?.invoke(userId, candidate)
            }
            override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) {}
            override fun onAddStream(stream: org.webrtc.MediaStream?) {}
            override fun onRemoveStream(stream: org.webrtc.MediaStream?) {}
            override fun onDataChannel(channel: org.webrtc.DataChannel?) {}
            override fun onRenegotiationNeeded() {}
            override fun onAddTrack(receiver: RtpReceiver?, streams: Array<out org.webrtc.MediaStream>?) {}
        }) ?: return
        localAudioTrack?.let { pc.addTrack(it, listOf("local")) }
        connections[userId] = pc
        if (createOffer) {
            val constraints = MediaConstraints().apply {
                mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"))
                mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "false"))
            }
            pc.createOffer(object : SdpObserver {
                override fun onCreateSuccess(sdp: SessionDescription?) {
                    if (sdp == null) return
                    pc.setLocalDescription(object : SdpObserver {
                        override fun onCreateSuccess(p0: SessionDescription?) {}
                        override fun onSetSuccess() { onSdp(sdp) }
                        override fun onCreateFailure(p0: String?) {}
                        override fun onSetFailure(p0: String?) {}
                    }, sdp)
                }
                override fun onSetSuccess() {}
                override fun onCreateFailure(error: String?) {}
                override fun onSetFailure(error: String?) {}
            }, constraints)
        }
    }

    fun handleOffer(fromUserId: String, sdp: String, onAnswer: (SessionDescription) -> Unit) {
        if (!connections.containsKey(fromUserId)) {
            ensurePeer(fromUserId, false) {}
        }
        val pc = connections[fromUserId] ?: return
        pc.setRemoteDescription(object : SdpObserver {
            override fun onCreateSuccess(p0: SessionDescription?) {}
            override fun onSetSuccess() {
                pc.createAnswer(object : SdpObserver {
                    override fun onCreateSuccess(sdp: SessionDescription?) {
                        if (sdp == null) return
                        pc.setLocalDescription(object : SdpObserver {
                            override fun onCreateSuccess(p0: SessionDescription?) {}
                            override fun onSetSuccess() { onAnswer(sdp) }
                            override fun onCreateFailure(p0: String?) {}
                            override fun onSetFailure(p0: String?) {}
                        }, sdp)
                    }
                    override fun onSetSuccess() {}
                    override fun onCreateFailure(error: String?) {}
                    override fun onSetFailure(error: String?) {}
                }, MediaConstraints())
            }
            override fun onCreateFailure(p0: String?) {}
            override fun onSetFailure(p0: String?) {}
        }, SessionDescription(SessionDescription.Type.OFFER, sdp))
    }

    fun handleAnswer(fromUserId: String, sdp: String) {
        connections[fromUserId]?.setRemoteDescription(object : SdpObserver {
            override fun onCreateSuccess(p0: SessionDescription?) {}
            override fun onSetSuccess() {}
            override fun onCreateFailure(p0: String?) {}
            override fun onSetFailure(p0: String?) {}
        }, SessionDescription(SessionDescription.Type.ANSWER, sdp))
    }

    fun handleIce(fromUserId: String, sdpMid: String?, mLineIndex: Int, candidate: String) {
        connections[fromUserId]?.addIceCandidate(org.webrtc.IceCandidate(sdpMid, mLineIndex, candidate))
    }

    fun removePeer(userId: String) {
        val pc = connections.remove(userId) ?: return
        try { pc.close() } catch (_: Exception) {}
        try { pc.dispose() } catch (_: Exception) {}
    }

    fun closeAll() {
        for ((_, pc) in connections) {
            try { pc.close() } catch (_: Exception) {}
            try { pc.dispose() } catch (_: Exception) {}
        }
        connections.clear()
        try { localAudioTrack?.dispose() } catch (_: Exception) {}
        localAudioTrack = null
        try { audioSource?.dispose() } catch (_: Exception) {}
        audioSource = null
        try { factory?.dispose() } catch (_: Exception) {}
        factory = null
        try { eglBase.release() } catch (_: Exception) {}
    }
}
